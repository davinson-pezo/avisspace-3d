"""Independent numerical check. Run node tests/manifold-regression.cjs first."""
import json
from pathlib import Path
import numpy as np

fixture = json.loads(Path('/tmp/avis-manifold-reference.json').read_text())
rows = np.array(fixture['rows'])
fit = rows[fixture['active']]
mean = fit.mean(axis=0)
centered = fit - mean
values, vectors = np.linalg.eigh(centered.T @ centered / (len(fit) - 1))
order = np.argsort(values)[::-1][:3]
values, components = values[order], vectors[:, order].T
actual = fixture['result']
np.testing.assert_allclose(actual['eigenvalues'], values, rtol=1e-10, atol=1e-9)
for i in range(3):
    components[i] *= np.sign(components[i, np.argmax(abs(components[i]))])
np.testing.assert_allclose(actual['components'], components, rtol=1e-7, atol=1e-8)
np.testing.assert_allclose(actual['scores'], (rows - mean) @ components.T, rtol=1e-7, atol=1e-8)
print('PASS: eigenvalues, components and scores agree with independent NumPy eigh')
