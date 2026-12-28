"""Desktop-only tools. File selection belongs to the native shell."""
import csv, hashlib, io, json, os, sys, zipfile
from pathlib import Path
from email import policy
from email.parser import BytesParser

def read(path):
    p=Path(path)
    if p.is_symlink() or not p.is_file() or p.stat().st_size>16_000_000:
        raise ValueError('Select a regular file under 16 MB.')
    ext=p.suffix.lower()
    if ext in ('.xlsx','.docx'):
        with zipfile.ZipFile(p) as z:
            if sum(i.file_size for i in z.infolist())>60000000:
                raise ValueError('Document expands beyond 60 MB.')
    if ext=='.pdf':
        from pypdf import PdfReader
        return '\n'.join(page.extract_text() or '' for page in PdfReader(p).pages[:30])
    if ext=='.docx':
        from docx import Document
        return '\n'.join(a.text for a in Document(p).paragraphs)
    if ext=='.eml':
        m=BytesParser(policy=policy.default).parsebytes(p.read_bytes())
        body=m.get_body(preferencelist=('plain',))
        if not body: raise ValueError('Email needs a plain text body.')
        return str(m['subject'])+'\n'+body.get_content()
    if ext in ('.xlsx','.csv'):
        return '\n'.join(' | '.join(row) for row in rows(p))
    if ext in ('.txt','.md'): return p.read_text(encoding='utf-8-sig')
    raise ValueError('Unsupported file type.')

def rows(p):
    if p.suffix.lower()=='.xlsx':
        from openpyxl import load_workbook
        book=load_workbook(p,read_only=True,data_only=True)
        source=book.worksheets[0].values
    else:
        source=csv.reader(io.StringIO(p.read_text(encoding='utf-8-sig')))
    result=[]
    for i,row in enumerate(source):
        if i>=10000 or len(row)>100: raise ValueError('Limit is 10,000 rows and 100 columns.')
        result.append([str(v if v is not None else '').strip() for v in row])
    return result

def run(data):
    op=data['op']
    if op=='hardware':
        import psutil
        ram=round(psutil.virtual_memory().total/2**30)
        return f'{ram} GB RAM · Try qwen3-vl:'+('8b' if ram>=32 else '4b' if ram>=16 else '2b')
    if op=='voice':
        import sounddevice as sd, vosk
        model=vosk.Model(data['path'])
        audio=sd.rec(16000*6,samplerate=16000,channels=1,dtype='int16')
        sd.wait()
        rec=vosk.KaldiRecognizer(model,16000)
        rec.AcceptWaveform(audio.tobytes())
        return json.loads(rec.FinalResult())['text']
    if op=='read': return read(data['path'])[:6000]
    if op=='clean':
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill
        p=Path(data['path'])
        if p.stat().st_size>16000000: raise ValueError('File too large')
        if p.suffix.lower()=='.xlsx':
            with zipfile.ZipFile(p) as z:
                if sum(i.file_size for i in z.infolist())>60000000: raise ValueError('Workbook too large')
        w=Workbook(); sheet=w.active; sheet.title='Clean data'
        raw=rows(p)
        unique=list(dict.fromkeys(tuple(r) for r in raw if any(r)))
        if not unique: raise ValueError('No rows found')
        for i,row in enumerate(unique,1):
            for j,value in enumerate(row,1):
                cell=sheet.cell(i,j,value); cell.data_type='s'
                if i==1:
                    cell.font=Font(bold=True,color='FFFFFF')
                    cell.fill=PatternFill('solid',fgColor='215440')
        sheet.freeze_panes='A2'; sheet.auto_filter.ref=sheet.dimensions
        report=w.create_sheet('Summary')
        report.append(['Input rows',len(raw)])
        report.append(['Blank or duplicate rows removed',len(raw)-len(unique)])
        with open(data['output'],'xb') as out: w.save(out)
        return f'Saved {len(unique)} rows including header. Removed {len(raw)-len(unique)}.'
    if op=='scan':
        root=Path(data['path']); seen={}; duplicates=[]; moves=[]
        for p in sorted(root.iterdir()):
            if p.name.startswith('.') or p.is_symlink() or not p.is_file(): continue
            if len(moves)>=500: raise ValueError('Choose a folder with at most 500 files.')
            if p.stat().st_size<=64000000:
                with p.open('rb') as f: digest=hashlib.file_digest(f,'sha256').hexdigest()
                if digest in seen: duplicates.append([seen[digest],p.name])
                seen[digest]=p.name
            folder='Stride '+(p.suffix[1:].upper() if p.suffix[1:].isascii() and p.suffix[1:].isalnum() else 'Other')
            moves.append([str(p),str(root/folder/p.name),p.stat().st_mtime_ns,p.stat().st_size])
        return dict(moves=moves,duplicates=duplicates)
    raise ValueError('Unknown tool')

if __name__=='__main__':
    try: print(json.dumps({'result':run(json.load(sys.stdin))}))
    except Exception as exc: print(json.dumps({'error':str(exc)}))
