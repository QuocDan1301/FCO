# Chờ hai luồng crawl đang chạy xong rồi: dò slug (discover.py) -> crawl lại phần còn thiếu.
import sys, os, time, subprocess
D = sys.argv[1]; here = os.path.dirname(os.path.abspath(__file__))
done = lambda f: os.path.exists(os.path.join(D, f)) and any(l.startswith(('DONE', 'STOP')) for l in open(os.path.join(D, f), encoding='utf-8'))
while not (done('crawl.log') and done('crawl-rev.log')): time.sleep(60)
py = [sys.executable, '-I', '-X', 'utf8']
print('discover', subprocess.run(py + [os.path.join(here, 'discover.py'), D]).returncode, flush=True)
print('crawl', subprocess.run(py + [os.path.join(here, 'crawl.py'), D]).returncode, flush=True)
