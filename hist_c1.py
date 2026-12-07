import subprocess, re
def git(*a):
    r = subprocess.run(['git'] + list(a), capture_output=True, text=True, encoding='utf-8', errors='replace')
    return r.stdout

log = git('log','--all','--format=%h|%ad|%s','--date=format:%m-%d %H:%M','--','js/data.js')
print('%-9s %-24s %s' % ('commit', 'c1 options', 'message'))
print('-' * 78)
for line in log.strip().split('\n'):
    if not line.strip(): continue
    h, rest = line.split('|', 1)
    d = git('show', h + ':js/data.js')
    m = re.search(r"id: 'c1'.{0,400}?\]", d, re.S)
    if not m:
        print('%-9s %-24s %s' % (h, '(??? c1)', rest[:44])); continue
    opts = re.findall(r"to: '([^']+)'", m.group(0))
    print('%-9s %-24s %s' % (h, ('[%d] %s' % (len(opts), ','.join(opts))), rest[:44]))
print()
print('=== ????? ===')
print(git('branch','-a').strip())
print('=== ??????? ?????? ??? git ===')
print(len(git('ls-files').strip().split('\n')), 'tracked files')
