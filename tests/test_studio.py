import tempfile, unittest
from pathlib import Path
from stride.studio import run,read
from stride.engine import Engine
from stride.policy import UserError

class Tools(unittest.TestCase):
    def test_workbook(self):
        from openpyxl import load_workbook
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'Test.csv';out=p.with_suffix('.xlsx')
            p.write_text('Name,Cost\n Test ,=1+2\nTest,=1+2\n\n')
            job=dict(op='clean',path=str(p),output=str(out))
            run(job)
            self.assertEqual(read(out),'Name | Cost\nTest | =1+2')
            self.assertEqual(load_workbook(out).active['B2'].data_type,'s')
            with self.assertRaises(FileExistsError):run(job)
    def test_mail(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'note.eml'
            p.write_text('Subject: Lunch\n\nTomorrow?')
            self.assertIn('Lunch\nTomorrow?',read(p))
    def test_duplicates(self):
        with tempfile.TemporaryDirectory() as d:
            for name in ['a.txt','b.md']:(Path(d)/name).write_text('same')
            self.assertEqual(run(dict(op='scan',path=d))['duplicates'],[['a.txt','b.md']])
    def test_bad_mask(self):
        with self.assertRaises(UserError):Engine().start('test','m','screen',[0,70,20,20])
    def test_word(self):
        from docx import Document
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'a.docx'
            doc=Document();doc.add_paragraph('Test content');doc.save(p)
            self.assertEqual(read(p),'Test content')
