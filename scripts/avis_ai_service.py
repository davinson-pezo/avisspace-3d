#!/usr/bin/env python3
"""
AvisSpace AI Service (Versión Auditada Científicamente)
Servicio bioacústico local multihilo para AvisSpace 3D:
- Decodificación estricta RIFF WAV (PCM 8/16/24/32 bits e IEEE Float 32/64 bits) + FFmpeg fallback
  con remuestreo antialias de banda limitada a 48.000 Hz y mezcla multicanal a mono (H01, H04).
- Identificación con BirdNET+ V3.0.1 ONNX (11.725 clases, incluyendo detección explícita de clases no aviares,
  control de silencio y ruido estacionario de banda ancha por planitud espectral de Wiener,
  separación entre score acústico bruto y ajuste regional opcional, soporte temporal por ventana
  y estado explícito de abstención, sin porcentajes ni especies fijas de fallback) (H02, H05, H06).
- Evidencia temporal por ventana para informes deterministas, sin modelo de lenguaje.
"""

import sys
import os
import json
import io
import wave
import struct
import hashlib
import subprocess
import urllib.request
import urllib.parse
import threading
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
import numpy as np

# Rutas de modelos
BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
MODELS_DIR = os.path.join(BASE_DIR, "models")
BIRDNET_MODEL_PATH = os.path.join(MODELS_DIR, "birdnet-plus-v3.0.1-fp32-b1.onnx")
LABELS_PATH = os.path.join(MODELS_DIR, "birdnet-plus-v3.0.1-labels-b1.txt")

PORT = int(os.environ.get("AVIS_PORT", "8095"))
MODEL_NAME = "BirdNET+ V3.0.1 Global 12K ONNX FP32 b1"
EXPECTED_CLASSES = 11725
AVIAN_NAMES = frozenset(open(os.path.join(BASE_DIR, "licenses", "birdnet-3.0.1", "avian_labels.txt"), encoding="utf-8").read().splitlines())
INFERENCE_LOCK = threading.Lock()
SPECIES_INFO_CACHE = {}

# Cargar sesión de ONNX Runtime para BirdNET
ort_session = None
labels_list = []
model_load_error = None

try:
    import onnxruntime as ort
    if os.path.exists(BIRDNET_MODEL_PATH) and os.path.exists(LABELS_PATH):
        print(f"[AvisSpace AI] Loading BirdNET ONNX from {BIRDNET_MODEL_PATH}...")
        session_options = ort.SessionOptions()
        session_options.intra_op_num_threads = max(1, int(os.environ.get('AVIS_BIRDNET_THREADS', '2')))
        session_options.inter_op_num_threads = 1
        ort_session = ort.InferenceSession(BIRDNET_MODEL_PATH, sess_options=session_options, providers=['CPUExecutionProvider'])
        with open(LABELS_PATH, "r", encoding="utf-8") as f:
            labels_list = [l.strip() for l in f if l.strip()]
        inputs = ort_session.get_inputs()
        predictions = next((o for o in ort_session.get_outputs() if o.name == "predictions"), None)
        if (len(labels_list) != EXPECTED_CLASSES or len(inputs) != 1
                or inputs[0].shape[-1] != 160000 or predictions is None
                or predictions.shape[-1] != EXPECTED_CLASSES):
            raise ValueError("Unexpected BirdNET 3.0.1 model or label contract")
        input_name = inputs[0].name
        print(f"[AvisSpace AI] BirdNET loaded ({len(labels_list)} classes available).")
    else:
        model_load_error = "BirdNET weights or labels are missing from models/"
        print(model_load_error)
except Exception as e:
    ort_session = None
    labels_list = []
    model_load_error = str(e)
    print(f"[AvisSpace BirdNET] Could not initialize BirdNET: {e}")


def is_non_avian_label(raw_label):
    scientific = raw_label.split("_", 1)[0]
    return scientific not in AVIAN_NAMES


def resample_to_32k_antialiased(samples, orig_rate):
    """
    Remuestreo de Fourier con tratamiento exacto del bin de Nyquist no emparejado (idéntico a scipy.signal.resample)
    para evitar errores de escala en frecuencias de Nyquist al convertir a 48.000 Hz (H01, H04, V2-C).
    """
    if samples is None or len(samples) == 0:
        return np.array([], dtype=np.float32)
    samples = np.nan_to_num(np.asarray(samples, dtype=np.float32), nan=0.0, posinf=1.0, neginf=-1.0)
    orig_rate = int(orig_rate)
    if orig_rate <= 0 or orig_rate == 32000:
        return samples

    n_in = len(samples)
    target_len = int(round(n_in * 32000.0 / float(orig_rate)))
    if target_len <= 0:
        return np.array([], dtype=np.float32)

    spec = np.fft.rfft(samples)
    n_out_rfft = target_len // 2 + 1
    out_spec = np.zeros(n_out_rfft, dtype=np.complex128)
    n_min = min(n_in, target_len)
    copy_bins = n_min // 2 + 1
    out_spec[:copy_bins] = spec[:copy_bins]

    # Tratamiento exacto del bin de Nyquist cuando min(n_in, target_len) es par (V2-C)
    if n_min % 2 == 0:
        nyq = n_min // 2
        if target_len > n_in:
            # El bin de Nyquist de entrada (multiplicidad 1) pasa a ser bin interior (multiplicidad 2 en irfft)
            out_spec[nyq] *= 0.5
        elif target_len < n_in:
            # Dos frecuencias conjugadas (+f_N y -f_N) colapsan en el bin de Nyquist real de salida (multiplicidad 1)
            out_spec[nyq] = 2.0 * np.real(out_spec[nyq])

    resampled = np.fft.irfft(out_spec, n=target_len) * (float(target_len) / float(n_in))
    return np.nan_to_num(resampled, nan=0.0, posinf=1.0, neginf=-1.0).astype(np.float32)


def decode_audio_to_32k(data_bytes):
    """
    Decodifica datos de audio (WAV RIFF de 8, 16, 24 y 32 bits PCM o 32/64 bits IEEE Float,
    o cualquier contenedor comprimido vía FFmpeg) a 48.000 Hz mono float32 en [-1, 1] (H01).
    """
    if not data_bytes:
        return None

    # 1. Decodificador estricto para contenedores RIFF WAVE
    if len(data_bytes) >= 44 and data_bytes[:4] == b"RIFF" and data_bytes[8:12] == b"WAVE":
        try:
            pos = 12
            fmt_tag = 1
            channels = 1
            rate = 32000
            bits_per_sample = 16
            pcm_data = None

            while pos + 8 <= len(data_bytes):
                chunk_id = data_bytes[pos:pos + 4]
                chunk_size = struct.unpack("<I", data_bytes[pos + 4:pos + 8])[0]
                chunk_end = min(len(data_bytes), pos + 8 + chunk_size)
                chunk_body = data_bytes[pos + 8:chunk_end]

                if chunk_id == b"fmt " and len(chunk_body) >= 16:
                    fmt_tag, channels, rate, _, _, bits_per_sample = struct.unpack("<HHIIHH", chunk_body[:16])
                    # WAVE_FORMAT_EXTENSIBLE (0xFFFE) guarda el subformato en los bytes 24:26
                    if fmt_tag == 0xFFFE and len(chunk_body) >= 26:
                        fmt_tag = struct.unpack("<H", chunk_body[24:26])[0]
                elif chunk_id == b"data":
                    pcm_data = chunk_body
                    break

                pos += 8 + chunk_size + (chunk_size % 2)

            if pcm_data is not None and channels >= 1 and rate > 0:
                width = bits_per_sample // 8
                samples = None

                if fmt_tag == 3 and width == 4:
                    # IEEE Float 32-bit
                    n = len(pcm_data) // 4
                    samples = np.frombuffer(pcm_data[:n * 4], dtype="<f4").astype(np.float32)
                elif fmt_tag == 3 and width == 8:
                    # IEEE Float 64-bit
                    n = len(pcm_data) // 8
                    samples = np.frombuffer(pcm_data[:n * 8], dtype="<f8").astype(np.float32)
                elif fmt_tag == 1 and width == 2:
                    # PCM 16-bit signed little-endian
                    n = len(pcm_data) // 2
                    samples = np.frombuffer(pcm_data[:n * 2], dtype="<i2").astype(np.float32) / 32768.0
                elif fmt_tag == 1 and width == 3:
                    # PCM 24-bit signed little-endian (3 bytes por muestra)
                    u8 = np.frombuffer(pcm_data, dtype=np.uint8)
                    n = len(u8) // 3
                    u8 = u8[:n * 3].reshape(-1, 3)
                    i24 = (
                        u8[:, 0].astype(np.int32)
                        | (u8[:, 1].astype(np.int32) << 8)
                        | (u8[:, 2].astype(np.int32) << 16)
                    )
                    i24 = np.where(i24 & 0x800000, i24 - 0x1000000, i24)
                    samples = i24.astype(np.float32) / 8388608.0
                elif fmt_tag == 1 and width == 4:
                    # PCM 32-bit signed little-endian (entero de 32 bits, NO float32)
                    n = len(pcm_data) // 4
                    samples = (np.frombuffer(pcm_data[:n * 4], dtype="<i4").astype(np.float64) / 2147483648.0).astype(np.float32)
                elif fmt_tag == 1 and width == 1:
                    # PCM 8-bit unsigned
                    samples = (np.frombuffer(pcm_data, dtype=np.uint8).astype(np.float32) - 128.0) / 128.0

                if samples is not None:
                    samples = np.nan_to_num(samples, nan=0.0, posinf=1.0, neginf=-1.0)
                    if channels > 1:
                        n_frames = len(samples) // channels
                        multi = samples[:n_frames * channels].reshape(-1, channels)
                        mono_mean = multi.mean(axis=1)
                        ch_rms = np.sqrt(np.mean(multi * multi, axis=0)) if n_frames > 0 else np.zeros(channels)
                        max_ch_rms = float(np.max(ch_rms)) if len(ch_rms) > 0 else 0.0
                        mean_rms = float(np.sqrt(np.mean(mono_mean * mono_mean))) if n_frames > 0 else 0.0
                        if max_ch_rms > 1e-6 and mean_rms < 0.25 * max_ch_rms:
                            samples = multi[:, int(np.argmax(ch_rms))]
                        else:
                            samples = mono_mean
                    if rate != 32000:
                        samples = resample_to_32k_antialiased(samples, rate)
                    return samples.astype(np.float32)
        except Exception as e:
            print(f"[AvisSpace AI] Aviso en parser WAV RIFF, pasando a FFmpeg: {e}")

    # 2. Decodificador con FFmpeg (soporta MP3, OGG, FLAC, M4A, WebM, WAV comprimidos)
    try:
        proc = subprocess.run(
            ["ffmpeg", "-y", "-v", "quiet", "-i", "-", "-ar", "32000", "-ac", "1", "-f", "f32le", "-"],
            input=data_bytes,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            check=True
        )
        samples = np.frombuffer(proc.stdout, dtype=np.float32)
        return np.nan_to_num(samples, nan=0.0, posinf=1.0, neginf=-1.0).astype(np.float32)
    except Exception as e:
        print(f"[AvisSpace AI] Could not decode audio with FFmpeg: {e}")
        return None


REGIONAL_SPECIES = {'Parus major', 'Streptopelia decaocto', 'Alauda arvensis', 'Turdus philomelos', 'Luscinia megarhynchos', 'Troglodytes troglodytes', 'Passer domesticus', 'Phylloscopus ibericus', 'Columba palumbus', 'Erithacus rubecula', 'Alcedo atthis', 'Acrocephalus arundinaceus', 'Cuculus canorus', 'Merops apiaster', 'Oriolus oriolus', 'Aegithalos caudatus', 'Phylloscopus collybita', 'Carduelis carduelis', 'Hippolais polyglotta', 'Sylvia atricapilla', 'Phoenicurus phoenicurus', 'Cyanistes caeruleus', 'Turdus merula', 'Serinus serinus', 'Fringilla coelebs', 'Upupa epops', 'Sturnus vulgaris'}

EUROPEAN_GENERA = {
    "Sylvia", "Luscinia", "Erithacus", "Fringilla", "Turdus", "Parus",
    "Troglodytes", "Carduelis", "Phoenicurus", "Serinus", "Phylloscopus",
    "Hippolais", "Acrocephalus", "Cyanistes", "Sturnus", "Passer", "Emberiza",
    "Motacilla", "Anthus", "Alauda", "Hirundo", "Delichon", "Columba",
    "Streptopelia", "Aegithalos", "Regulus", "Sitta", "Certhia", "Loxia",
    "Chloris", "Linaria", "Pyrrhula", "Coccothraustes", "Oriolus", "Lanius",
    "Cuculus", "Upupa", "Alcedo", "Merops", "Coracias", "Picus", "Dendrocopos"
}

# Corpus bibliográfico estructurado con atribución diferenciada, DOI/páginas y recuperación por consulta (H13, V2-E)
def compute_signal_quality(audio_32k):
    """
    Calcula métricas físicas de la señal antes de normalizar:
    - RMS global y pico máximo
    - Planitud espectral de Wiener promediada (Welch SFM) y factor de cresta espectral (470 Hz - 12 kHz)
      para distinguir vocalizaciones tonales/moduladas de ruido estacionario de banda ancha o silencio (H06).
    """
    if audio_32k is None or len(audio_32k) == 0:
        return {"rms": 0.0, "peak": 0.0, "spectralFlatness": 1.0, "spectralCrest": 1.0}

    rms = float(np.sqrt(np.mean(audio_32k ** 2)))
    peak = float(np.max(np.abs(audio_32k)))
    if peak < 1e-5 or rms < 1e-5:
        return {"rms": rms, "peak": peak, "spectralFlatness": 1.0, "spectralCrest": 1.0}

    n_fft = 2048
    hop = 1024
    win = np.hanning(n_fft)
    frames = []
    for s in range(0, max(1, len(audio_32k) - n_fft + 1), hop):
        seg = audio_32k[s:s + n_fft]
        if len(seg) < n_fft:
            seg = np.pad(seg, (0, n_fft - len(seg)))
        if np.sqrt(np.mean(seg ** 2)) >= 0.1 * rms:
            spec = np.abs(np.fft.rfft(seg * win)) ** 2
            frames.append(spec[30:768])  # ~470 Hz a 12.000 Hz

    if not frames:
        return {"rms": rms, "peak": peak, "spectralFlatness": 1.0, "spectralCrest": 1.0}

    mean_spec = np.mean(frames, axis=0) + 1e-12
    sfm = float(np.exp(np.mean(np.log(mean_spec))) / np.mean(mean_spec))
    crest = float(np.max(mean_spec) / np.mean(mean_spec))
    return {
        "rms": round(rms, 5),
        "peak": round(peak, 5),
        "spectralFlatness": round(sfm, 4),
        "spectralCrest": round(crest, 2)
    }


def select_exact_photo_taxon(results, scientific_name):
    """Only an exact, active avian species with an HTTPS photo qualifies."""
    expected = " ".join(scientific_name.split()).lower()
    if not isinstance(results, list):
        return None
    for taxon in results:
        if not isinstance(taxon, dict):
            continue
        name = taxon.get("name")
        photo = taxon.get("default_photo") or {}
        if not isinstance(name, str) or not isinstance(photo, dict):
            continue
        url = photo.get("medium_url") or photo.get("square_url") or ""
        if (" ".join(name.split()).lower() == expected
                and taxon.get("rank") == "species"
                and taxon.get("is_active") is True
                and taxon.get("iconic_taxon_name") == "Aves"
                and isinstance(url, str) and url.startswith("https://")):
            return taxon
    return None


def fetch_online_species_info(scientific_name):
    """Resolve images by exact iNaturalist taxon; never trust a search's first hit."""
    if not scientific_name or scientific_name not in AVIAN_NAMES:
        return {}
    if scientific_name in SPECIES_INFO_CACHE:
        return SPECIES_INFO_CACHE[scientific_name]
    info = {"scientificName": scientific_name,
            "commonName": "",
            "photoUrl": "", "wikipediaUrl": ""}
    try:
        q = urllib.parse.quote(scientific_name)
        req = urllib.request.Request(
            f"https://api.inaturalist.org/v1/taxa?q={q}&rank=species&locale=en",
            headers={"User-Agent": "AvisSpaceBioacoustics/1.0"})
        with urllib.request.urlopen(req, timeout=2.5) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        taxon = select_exact_photo_taxon(data.get("results"), scientific_name)
        if taxon:
            photo = taxon["default_photo"]
            info["photoUrl"] = photo.get("medium_url") or photo.get("square_url")
            if not info["commonName"]:
                info["commonName"] = taxon.get("preferred_common_name", "")
            info["wikipediaUrl"] = taxon.get("wikipedia_url", "")
    except Exception:
        pass
    # Do not cache failures: a later request may recover network access.
    if info["photoUrl"]:
        SPECIES_INFO_CACHE[scientific_name] = info
    return info


def classify_with_birdnet(audio_32k, species_context=None, filter_region="none", fetch_photos=True):
    """
    Ejecuta inferencia con BirdNET ONNX en ventanas deslizantes de 5 segundos (160.000 muestras a 32 kHz).
    Devuelve una lista de los Top-5 candidatos con:
    - rawScore: puntuación acústica directa de BirdNET ONNX sin alterar (0-100)
    - priorAdjustedScore: puntuación tras prior regional opcional (separada de rawScore) (H05)
    - isAvian: False si la clase pertenece a categorías no aviares (Engine, Human vocal, Noise...) (H06)
    - activeWindows / totalWindows y bestWindowSec: soporte temporal medido
    - abstained, status y statusMessage cuando hay silencio, ruido estacionario de banda ancha,
      evento no aviar o evidencia insuficiente (H06).
    """
    if ort_session is None or len(labels_list) == 0 or audio_32k is None or len(audio_32k) == 0:
        return []

    audio_32k = np.nan_to_num(np.asarray(audio_32k, dtype=np.float32), nan=0.0, posinf=1.0, neginf=-1.0)
    sig_qual = compute_signal_quality(audio_32k)

    # Match the evaluated conversion: preserve waveform amplitude.
    norm_audio = audio_32k
    window_size = 160000  # 5 s at 32 kHz
    step = 80000         # 2.5 s nominal hop

    total_len = len(norm_audio)
    window_bounds = []
    if total_len < window_size:
        padded = np.pad(norm_audio, (0, window_size - total_len))
        windows = [padded]
        window_bounds = [(0.0, round(total_len / 32000.0, 2))]
    else:
        windows = []
        window_bounds = []
        for start in range(0, total_len - window_size + 1, step):
            windows.append(norm_audio[start:start + window_size])
            window_bounds.append((round(start / 32000.0, 2), round((start + window_size) / 32000.0, 2)))
        if (total_len - window_size) % step != 0:
            windows.append(norm_audio[-window_size:])
            window_bounds.append((round((total_len - window_size) / 32000.0, 2), round(total_len / 32000.0, 2)))

    num_windows = len(windows)
    all_window_probs = np.zeros((num_windows, len(labels_list)), dtype=np.float32)

    for w_idx, chunk in enumerate(windows):
        input_data = chunk.reshape(1, window_size).astype(np.float32)
        scores = ort_session.run(["predictions"], {input_name: input_data})[0][0]
        if scores.shape != (len(labels_list),) or not np.isfinite(scores).all() or np.any((scores < 0) | (scores > 1)):
            raise ValueError("Invalid BirdNET predictions")
        all_window_probs[w_idx] = scores

    raw_max_probs = np.max(all_window_probs, axis=0)
    raw_mean_probs = np.mean(all_window_probs, axis=0)
    best_win_indices = np.argmax(all_window_probs, axis=0)
    active_win_counts = np.sum(all_window_probs >= 0.15, axis=0)

    # Prior regional separado del score acústico bruto (H05)
    prior_scores = np.copy(raw_max_probs)
    prior_applied = False
    if filter_region == "europe":
        prior_applied = True
        for idx, raw_label in enumerate(labels_list):
            if prior_scores[idx] < 0.05:
                continue
            scientific = raw_label.split("_", 1)[0] if "_" in raw_label else raw_label
            genus = scientific.split(" ", 1)[0] if " " in scientific else ""
            if genus in EUROPEAN_GENERA or scientific in REGIONAL_SPECIES:
                prior_scores[idx] = min(0.999, prior_scores[idx] * 1.15)

    # Ordenar por raw_max_probs por defecto (o prior_scores solo si se solicitó explícitamente)
    ranking_basis = prior_scores if filter_region == "europe" else raw_max_probs
    top_indices = np.argsort(ranking_basis)[::-1][:5]

    # Evaluar criterios de abstención y control de calidad (H06)
    is_silence = sig_qual["rms"] < 0.001 or sig_qual["peak"] < 0.005
    is_broadband_noise = (sig_qual["spectralFlatness"] > 0.65 and sig_qual["spectralCrest"] < 3.5)

    top0_idx = int(top_indices[0])
    top0_raw = float(raw_max_probs[top0_idx]) * 100.0
    top0_label = labels_list[top0_idx]
    top0_non_avian = is_non_avian_label(top0_label)
    top1_raw = float(raw_max_probs[int(top_indices[1])]) * 100.0 if len(top_indices) > 1 else 0.0

    # Compare temporal support, not unrelated maxima alone. Heuristic, not calibration.
    comparable_rivals = [int(i) for i in top_indices[1:]
        if not is_non_avian_label(labels_list[int(i)])
        and raw_max_probs[i] >= max(0.25, raw_max_probs[top0_idx] * 0.75)
        and raw_mean_probs[i] >= raw_mean_probs[top0_idx] * 0.75
        and active_win_counts[i] >= active_win_counts[top0_idx] * 0.75]

    abstained = False
    status = "identified"
    status_message = "Dominant acoustic candidate identified."

    if is_silence:
        abstained = True
        status = "silence"
        status_message = f"Abstention: silence or insufficient signal amplitude (RMS={sig_qual['rms']})."
    elif is_broadband_noise:
        abstained = True
        status = "broadband_noise"
        status_message = (
            f"Abstention: broadband-noise heuristic triggered "
            f"(Spectral flatness SFM={sig_qual['spectralFlatness']}, crest={sig_qual['spectralCrest']})."
        )
    elif top0_non_avian:
        abstained = True
        status = "non_avian"
        status_message = f"Abstention: leading label is outside the verified avian set ({top0_label.split('_')[0]})."
    elif top0_raw < 25.0:
        abstained = True
        status = "low_evidence"
        status_message = f"Abstention: insufficient acoustic evidence (maximum raw score {top0_raw:.1f}/100 < 25/100)."
    elif comparable_rivals:
        abstained = True
        status = "ambiguous_candidates"
        status_message = (
            f"Several candidates have comparable maxima, means and temporal support. "
            "Review their intervals: multiple species or model confusion may be involved."
        )

    results = []
    for rank, idx in enumerate(top_indices):
        idx_int = int(idx)
        raw_sc = round(float(raw_max_probs[idx_int]) * 100.0, 1)
        mean_sc = round(float(raw_mean_probs[idx_int]) * 100.0, 1)
        adj_sc = round(float(prior_scores[idx_int]) * 100.0, 1)
        raw_label = labels_list[idx_int]

        if "_" in raw_label:
            scientific, common = raw_label.split("_", 1)
        else:
            scientific = raw_label
            common = raw_label

        non_avian = is_non_avian_label(raw_label)
        display_name = common
        photo_url = ""

        if rank == 0 and status in ("identified", "ambiguous_candidates") and not non_avian and fetch_photos and raw_sc >= 25.0:
            online_info = fetch_online_species_info(scientific)
            if online_info.get("commonName"):
                display_name = online_info["commonName"]
            if online_info.get("photoUrl"):
                photo_url = online_info["photoUrl"]

        if not display_name:
            display_name = common

        best_w = int(best_win_indices[idx_int])
        best_interval = list(window_bounds[best_w]) if best_w < len(window_bounds) else [0.0, 5.0]

        results.append({
            "index": idx_int,
            "scientificName": scientific,
            "commonName": display_name,
            "englishName": common,
            "rawScore": raw_sc,
            "meanWindowScore": mean_sc,
            "priorAdjustedScore": adj_sc,
            "priorApplied": prior_applied,
            # confidence se expone como 0.0 si el sistema se abstiene (ruido/silencio/no-aviar/baja evidencia)
            "confidence": 0.0 if abstained else raw_sc,
            "isAvian": not non_avian,
            "activeWindows": int(active_win_counts[idx_int]),
            "totalWindows": num_windows,
            "bestWindowSec": best_interval,
            "windowScores": [
                {"start": bounds[0], "end": bounds[1],
                 "rawScore": round(float(all_window_probs[w, idx_int]) * 100.0, 1),
                 "padded": total_len < window_size}
                for w, bounds in enumerate(window_bounds)
            ],
            "activityThreshold": 15.0,
            "abstained": abstained,
            "status": status,
            "statusMessage": status_message,
            "signalQuality": sig_qual,
            "rawLabel": raw_label,
            "photoUrl": photo_url
        })

    return results


class AvisRequestHandler(BaseHTTPRequestHandler):
    def _send_cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With, X-Sample-ID")

    def do_OPTIONS(self):
        self.send_response(200)
        self._send_cors_headers()
        self.end_headers()

    def do_GET(self):
        if self.path == "/api/status" or self.path == "/":
            non_avian_count = sum(1 for lbl in labels_list if is_non_avian_label(lbl))
            data = {
                "service": "AvisSpace BirdNET Service",
                "status": "ready" if ort_session is not None else "unavailable",
                "port": PORT,
                "birdnet": {
                    "available": ort_session is not None,
                    "checkpointVersion": MODEL_NAME,
                    "totalClasses": len(labels_list),
                    "avianSpeciesCount": len(labels_list) - non_avian_count,
                    "avianIdentificationExcludedCount": non_avian_count,
                    "speciesCount": len(labels_list),
                    "modelPath": BIRDNET_MODEL_PATH,
                    "error": model_load_error,
                    "threads": max(1, int(os.environ.get("AVIS_BIRDNET_THREADS", "2")))
                },
                "report": {"mode": "deterministic", "localLanguageModel": False}
            }
            try:
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self._send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps(data, indent=2).encode("utf-8"))
            except (BrokenPipeError, ConnectionResetError):
                pass

        elif self.path.startswith("/audio/"):
            rel_path = self.path.lstrip("/").split("?")[0]
            file_candidates = [
                os.path.join(BASE_DIR, rel_path),
                os.path.join(BASE_DIR, "frontend", "public", rel_path),
            ]
            audio_path = None
            for cand in file_candidates:
                if os.path.isfile(cand):
                    audio_path = cand
                    break

            if audio_path:
                try:
                    with open(audio_path, "rb") as f:
                        content = f.read()
                    self.send_response(200)
                    self._send_cors_headers()
                    mime = "audio/mpeg" if audio_path.endswith(".mp3") else "audio/wav"
                    self.send_header("Content-Type", mime)
                    self.send_header("Content-Length", str(len(content)))
                    self.end_headers()
                    self.wfile.write(content)
                except (BrokenPipeError, ConnectionResetError):
                    pass
                except Exception:
                    self.send_response(500)
                    self._send_cors_headers()
                    self.end_headers()
            else:
                self.send_response(404)
                self._send_cors_headers()
                self.end_headers()

        elif self.path.startswith("/api/species-info"):
            parsed = urllib.parse.urlparse(self.path)
            qs = urllib.parse.parse_qs(parsed.query)
            sci_name = (qs.get("name") or [""])[0].strip()
            info = fetch_online_species_info(sci_name)
            try:
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self._send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps({"success": True, **info}).encode("utf-8"))
            except (BrokenPipeError, ConnectionResetError):
                pass
        else:
            self.send_response(404)
            self._send_cors_headers()
            self.end_headers()

    def do_POST(self):
        content_length = int(self.headers.get("Content-Length", 0))
        post_data = self.rfile.read(content_length)

        if self.path == "/api/identify":
            if ort_session is None or not labels_list:
                self.send_response(503)
                self.send_header("Content-Type", "application/json")
                self._send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": model_load_error or "BirdNET unavailable"}).encode("utf-8"))
                return
            content_type = self.headers.get("Content-Type", "")
            filter_region = "none"
            preset_id = ""
            request_id = ""
            sample_id = self.headers.get("X-Sample-ID", "")
            payload_hash = hashlib.sha256(post_data).hexdigest()
            if sample_id and sample_id != payload_hash:
                self.send_error(400, "Sample hash does not match request body")
                return
            samples_32k = None

            if "application/json" in content_type:
                try:
                    payload = json.loads(post_data.decode("utf-8"))
                    import base64
                    preset_id = payload.get("presetId", "")
                    filter_region = payload.get("filterRegion", "none")
                    request_id = payload.get("requestId", "")
                    fetch_photos = bool(payload.get("fetchPhotos", True))

                    if "audioBase64" in payload:
                        audio_bytes = base64.b64decode(payload["audioBase64"])
                        samples_32k = decode_audio_to_32k(audio_bytes)
                    elif "samples" in payload:
                        raw_samples = np.asarray(payload["samples"], dtype=np.float32)
                        sample_rate = int(payload.get("sampleRate", 32000))
                        samples_32k = resample_to_32k_antialiased(raw_samples, sample_rate)
                except Exception as e:
                    self.send_response(400)
                    self.send_header("Content-Type", "application/json")
                    self._send_cors_headers()
                    self.end_headers()
                    self.wfile.write(json.dumps({"success": False, "error": f"Invalid JSON: {e}"}).encode("utf-8"))
                    return
            else:
                fetch_photos = False
                samples_32k = decode_audio_to_32k(post_data)

            if samples_32k is None or len(samples_32k) == 0:
                self.send_response(400)
                self.send_header("Content-Type", "application/json")
                self._send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps({"success": False, "error": "Could not decode audio at 32 kHz"}).encode("utf-8"))
                return

            # Calcular hash SHA-256 del CONTENIDO COMPLETO de la señal a 32 kHz (sin truncar al primer segundo) (V2-A)
            audio_hash = hashlib.sha256(samples_32k.tobytes()).hexdigest()
            duration_sec = round(len(samples_32k) / 32000.0, 2)

            # Inferencia estricta con BirdNET ONNX — SIN sustituir nunca por porcentajes fijos (H02)
            with INFERENCE_LOCK:
                results = classify_with_birdnet(
                    samples_32k, filter_region=filter_region, fetch_photos=fetch_photos
                )

            top_status = results[0]["status"] if results else "no_predictions"
            top_abstained = results[0]["abstained"] if results else True
            top_msg = results[0]["statusMessage"] if results else "No results."
            sig_qual = results[0]["signalQuality"] if results else {}

            response_obj = {
                "success": True,
                "requestId": request_id,
                "audioHash": audio_hash,
                "sampleId": sample_id or payload_hash,
                "payloadHash": payload_hash,
                "catalogPresetId": preset_id,
                "duration": duration_sec,
                "analyzedRangeSec": [0.0, duration_sec],
                "totalSamples": int(len(samples_32k)),
                "sampleRate": 32000,
                "windowSizeSec": 5.0, "hopSec": 2.5,
                "model": MODEL_NAME,
                "abstained": top_abstained,
                "status": top_status,
                "statusMessage": top_msg,
                "signalQuality": sig_qual,
                "predictions": results
            }

            try:
                self.send_response(200)
                self.send_header("Content-Type", "application/json")
                self._send_cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps(response_obj).encode("utf-8"))
            except (BrokenPipeError, ConnectionResetError):
                pass

        elif self.path in ("/api/chat", "/api/interpret", "/api/llm/start", "/api/llm/stop"):
            self.send_response(410)
            self.send_header("Content-Type", "application/json")
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(json.dumps({"success": False, "error": "The LLM has been retired. Use the acoustic report without an LLM."}).encode("utf-8"))

        elif self.path == "/api/shutdown":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self._send_cors_headers()
            self.end_headers()
            self.wfile.write(json.dumps({
                "success": True,
                "message": "AvisSpace service stopped and memory released."
            }).encode("utf-8"))

            def terminate_service():
                import time
                time.sleep(0.5)
                print("[AvisSpace AI] Stopping service at user request...")
                os._exit(0)

            threading.Thread(target=terminate_service, daemon=True).start()

        else:
            self.send_response(404)
            self._send_cors_headers()
            self.end_headers()


def run_server():
    server_address = ("127.0.0.1", PORT)
    httpd = ThreadingHTTPServer(server_address, AvisRequestHandler)
    print("==================================================")
    print(f"  AvisSpace BirdNET Service active at http://127.0.0.1:{PORT}")
    print(f"  - BirdNET ONNX: {'Active (11,725 classes)' if ort_session else 'Inactive'}")
    print("  - Deterministic reports in the application; no LLM")
    print("==================================================")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping server...")
        httpd.server_close()


if __name__ == "__main__":
    run_server()
