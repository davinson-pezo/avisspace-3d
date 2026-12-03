"""Evaluate a human-annotated recording manifest. Does not tune thresholds or download data."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path


def validate_manifest(path):
    rows = json.loads(path.read_text())
    if not isinstance(rows, list) or not rows:
        raise ValueError('El manifiesto debe contener grabaciones anotadas; no se generan etiquetas automáticamente.')
    groups, hashes = {}, {}
    for row in rows:
        for key in ('file', 'labels', 'group', 'split', 'annotator'):
            if key not in row:
                raise ValueError(f'Falta {key}')
        if row['split'] not in ('calibration', 'test') or not isinstance(row['labels'],list):
            raise ValueError('split debe ser calibration/test y labels una lista de nombres científicos.')
        if not row['annotator'] or not row['group']:
            raise ValueError('Faltan anotador o grupo independiente.')
        audio = (path.parent / row['file']).resolve()
        digest = hashlib.sha256(audio.read_bytes()).hexdigest()
        for index,key in ((groups,row['group']),(hashes,digest)):
            if key in index and index[key] != row['split']:
                raise ValueError('Fuga entre calibración y test: grupo o audio duplicado.')
            index[key]=row['split']
        row['_path']=str(audio);row['sha256']=digest
    return rows


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('manifest',type=Path)
    parser.add_argument('--validate-only',action='store_true')
    parser.add_argument('--output',type=Path,default=Path('birdnet-evaluation.json'))
    args=parser.parse_args();rows=validate_manifest(args.manifest)
    if args.validate_only:
        print(f'Manifiesto válido: {len(rows)} grabaciones. Las etiquetas requieren revisión humana.');return
    module_path=Path(__file__).with_name('avis_ai_service.py')
    spec=importlib.util.spec_from_file_location('avis',module_path);avis=importlib.util.module_from_spec(spec);spec.loader.exec_module(avis)
    results=[]
    for row in rows:
        if row['split']!='test':continue
        samples=avis.decode_audio_to_48k(Path(row['_path']).read_bytes())
        if samples is None or len(samples)==0:raise ValueError(f'Audio no decodificable: {row["file"]}')
        predictions=avis.classify_with_birdnet(samples,filter_region='none',fetch_photos=False)
        top=predictions[0] if predictions else None
        accepted=bool(top and not top['abstained'] and top['status']=='identified')
        results.append({k:v for k,v in row.items() if k!='_path'} | {'predictions':predictions,'accepted':accepted,
            'correct_top1':bool(accepted and top['scientificName'] in row['labels']),
            'negative_false_accept':bool(accepted and not row['labels'])})
    positives=[r for r in results if r['labels']];negatives=[r for r in results if not r['labels']];accepted=[r for r in results if r['accepted']]
    ratio=lambda n,d:n/d if d else None
    report={'n_test':len(results),'accepted_coverage':ratio(len(accepted),len(results)),
        'accepted_top1_accuracy':ratio(sum(r['correct_top1'] for r in accepted),len(accepted)),
        'positive_top1_recall':ratio(sum(r['correct_top1'] for r in positives),len(positives)),
        'negative_false_accept_rate':ratio(sum(r['negative_false_accept'] for r in negatives),len(negatives)),
        'limitations':['Recording-level top-1 evaluation, not event-level detection','No calibration fitted','No independent validation of annotations','No confidence intervals; pilot only'],
        'backendSha256':hashlib.sha256(module_path.read_bytes()).hexdigest(),
        'modelSha256':hashlib.sha256(Path(avis.BIRDNET_MODEL_PATH).read_bytes()).hexdigest(),'results':results}
    args.output.write_text(json.dumps(report,ensure_ascii=False,indent=2));print(f'Resultados: {args.output}')

if __name__=='__main__':main()
