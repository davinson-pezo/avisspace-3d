"""Read-only numerical/contract regression tests; does not load models or use the network."""
import ast
import json
import unittest
from pathlib import Path
import numpy as np
from scipy.signal import resample

SOURCE = Path(__file__).resolve().parents[1] / 'scripts/avis_ai_service.py'
tree = ast.parse(SOURCE.read_text())
namespace = {'np': np, 'NON_AVIAN_PREFIXES': {'Noise'}, 'REGIONAL_SPECIES': set(), 'EUROPEAN_GENERA': set()}
for name in ['resample_to_48k_antialiased', 'sigmoid', 'is_non_avian_label', 'compute_signal_quality', 'classify_with_birdnet']:
    fn = next(x for x in tree.body if isinstance(x, ast.FunctionDef) and x.name == name)
    exec(compile(ast.Module(body=[fn], type_ignores=[]), str(SOURCE), 'exec'), namespace)

class ScientificContracts(unittest.TestCase):
    def test_resampling_even_odd_and_nyquist(self):
        rng = np.random.default_rng(42)
        for n in [7,8,15,16,101,102]:
            for rate in [22050,24000,44100,48000,96000]:
                x = rng.normal(size=n).astype(np.float32)
                np.testing.assert_allclose(namespace['resample_to_48k_antialiased'](x,rate), resample(x.astype(float),round(n*48000/rate)),atol=1e-6)
        np.testing.assert_allclose(namespace['resample_to_48k_antialiased'](np.array([1,-1]*4),24000),[1,0,-1,0]*4,atol=1e-6)

    def classify(self, duration, probabilities, silent=False):
        class Session:
            def run(self, _, inputs):
                assert inputs['INPUT'].shape == (1,144000)
                p = np.array(probabilities)
                return [np.log(p/(1-p))[None,:]]
        namespace.update(ort_session=Session(), labels_list=['Sylvia atricapilla_Blackcap','Turdus merula_Blackbird','Noise_Noise'])
        audio = np.zeros(round(duration*48000),dtype=np.float32) if silent else (.3*np.sin(np.arange(round(duration*48000))*2*np.pi*3000/48000)).astype(np.float32)
        return namespace['classify_with_birdnet'](audio,fetch_photos=False)[0]

    def test_temporal_support_covers_tail(self):
        result=self.classify(4.1,[.9,.05,.01])
        self.assertEqual([(w['start'],w['end']) for w in result['windowScores']],[(0,3),(1.1,4.1)])
        self.assertEqual(result['totalWindows'],2)
        self.assertEqual(result['activeWindows'],2)
        self.assertEqual(result['rawScore'],90)
        self.assertEqual(result['meanWindowScore'],90)
        self.assertFalse(result['abstained'])

    def test_isolated_secondary_peak_does_not_veto_persistent_species(self):
        class Session:
            index = 0
            def run(self, _, inputs):
                p = np.array([.99, .875 if self.index == 2 else .01, .001])
                self.index += 1
                return [np.log(p/(1-p))[None,:]]
        namespace.update(ort_session=Session(), labels_list=['Pica pica_Magpie','Motacilla cinerea_Wagtail','Noise_Noise'])
        audio = (.3*np.sin(np.arange(12*48000)*2*np.pi*3000/48000)).astype(np.float32)
        results = namespace['classify_with_birdnet'](audio,fetch_photos=False)
        self.assertFalse(results[0]['abstained'])
        self.assertEqual(results[0]['activeWindows'],7)
        self.assertEqual(results[1]['activeWindows'],1)

    def test_short_audio_uses_real_interval(self):
        result=self.classify(1,[.9,.05,.01])
        self.assertEqual(result['bestWindowSec'],[0,1])
        self.assertTrue(result['windowScores'][0]['padded'])

    def test_silence_and_ambiguity_abstain(self):
        for silent,probs,status in [(True,[.9,.05,.01],'silence'),(False,[.9,.8,.01],'ambiguous_candidates'),(False,[.05,.01,.9],'non_avian'),(False,[.1,.05,.01],'low_evidence')]:
            result=self.classify(3,probs,silent)
            self.assertTrue(result['abstained'])
            self.assertEqual(result['confidence'],0)
            self.assertEqual(result['status'],status)

if __name__ == '__main__': unittest.main()
