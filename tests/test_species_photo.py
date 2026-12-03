import ast
import unittest
from pathlib import Path
source=Path(__file__).resolve().parents[1]/'scripts/avis_ai_service.py'
tree=ast.parse(source.read_text())
fn=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name=='select_exact_photo_taxon')
namespace={}
exec(compile(ast.Module(body=[fn],type_ignores=[]),str(source),'exec'),namespace)
select=namespace['select_exact_photo_taxon']
class PhotoTests(unittest.TestCase):
    def test_exact_taxon_only(self):
        exact=dict(name='Merops apiaster',rank='species',is_active=True,iconic_taxon_name='Aves',default_photo={'medium_url':'https://example.org/bird.jpg'})
        wrong=dict(exact,name='Merops orientalis')
        self.assertIs(select([wrong,exact],' Merops   apiaster '),exact)
        for change in [dict(name='Merops orientalis'),dict(name='Merops apiaster subspecies'),dict(rank='genus'),dict(is_active=False),dict(iconic_taxon_name='Plantae'),dict(default_photo=None),dict(default_photo={'medium_url':'http://example.org/bird.jpg'})]:
            self.assertIsNone(select([dict(exact,**change)],'Merops apiaster'))
        self.assertIsNone(select(None,'Merops apiaster'))
if __name__=='__main__':unittest.main()
