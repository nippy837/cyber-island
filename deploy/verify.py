"""在隔离实例创建两个临时岛，核验真实请求、存档、奖励和相册隔离。"""
import json
import re
import secrets
import sys
from concurrent.futures import ThreadPoolExecutor
from http.cookiejar import CookieJar
from urllib import error, request

if not __debug__ or sys.argv[1:] != ['--isolated']:
    sys.exit('请先连接独立测试库和本机 8080 端口的测试实例，再运行 python3 deploy/verify.py --isolated')

BASE = 'http://127.0.0.1:8080/api/island'


class LocalOnly(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError('验证请求不允许重定向')


def client():
    browser = request.build_opener(request.ProxyHandler({}), LocalOnly(), request.HTTPCookieProcessor(CookieJar()))
    context = 'guest'

    def api(path='', data=None, allowed=(200,)):
        nonlocal context
        headers = {'X-Island-Context': context, 'Content-Type': 'application/json', 'X-Request-Id': 'client-id'}
        body = None if data is None else json.dumps(data).encode()
        try:
            response = browser.open(request.Request(BASE + path, body, headers), timeout=12)
        except error.HTTPError as exc:
            response = exc
        with response:
            assert re.fullmatch(r'[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}',
                                response.headers.get('X-Request-Id', '')), '缺少服务端请求追踪号'
            result = json.load(response)
            assert response.status in allowed, (path, response.status, result.get('message'))
            if response.status != 200:
                return None
            if path == '/register':
                context = response.headers['X-Island-Context']
            assert context and context == response.headers['X-Island-Context']
            return result

    return api


def register(api):
    name = 'mvp_' + secrets.token_hex(7)
    return api('/register', {'username': name, 'password': secrets.token_urlsafe(22)})


a, b = client(), client()
assert a()['xp'] == 0
a('/album', allowed=(401,))
state = register(a)
rules = state['rules']
assert (state['coins'], state['xp'], state['level']) == (0, 0, 1)
assert len(a('/album')['entries']) == 1


def act(kind, value='', allowed=(200,), **fields):
    body = dict(type=kind, value=value, revision=state['revision'], **fields)
    result = a('/action', body, allowed)
    if result is not None:
        state.update(result)


act('CHECK_IN')
act('CHECK_IN', allowed=(400,))
act('PICK_APPLE', '0')
act('ADD_TODO', '私人读书计划', category='study', daily=True, goalDays=7)
task = state['todos'][0]['id']
tree = state['life']['goals'][0]
assert tree['taskKey'] == task
a('/life', dict(type='CHECK_GOAL', value=tree['id'], revision=state['revision']), (400,))
payload = dict(type='COMPLETE_TODO', value=task, revision=state['revision'])
with ThreadPoolExecutor(max_workers=2) as pool:
    results = list(pool.map(lambda _: a('/action', payload, (200, 400, 409)), range(2)))
assert sum(r is not None for r in results) == 1
state = a()
assert (state['coins'], state['xp']) == (47, 26)
assert state['life']['goals'][0]['days'] == 1
assert state['life']['treeDays'] == 1
assert len(a('/history?date=' + state['today'])['entries']) == 1
assert rules['daily']['xp'] + rules['apple']['xp'] + rules['todo']['xp'] == state['xp']
assert rules['prices']['boat'] == 150 and state['seeds']['sunflower']['reward'] == 70
print('通过：账号、签到、关联待办与并发结算')

act('PLANT', 'sunflower', plot=2)
act('PLANT', 'tulip', plot=2, allowed=(400,))
act('PLANT', 'daisy', plot=3, allowed=(400,))
act('HARVEST', '2', allowed=(400,))
assert state['plots'][:2] == [None, None] and state['plots'][2]['kind'] == 'sunflower'
shot = a('/album', {})
photos = a('/album')['entries']
assert len(photos) == 2 and shot == photos[0] and photos[0]['manual'] and not photos[1]['manual']
assert photos[0]['scene']['plots'][2]['kind'] == 'sunflower' and not any(photos[1]['scene']['plots'])
assert a()['revision'] == state['revision']
assert '私人读书计划' not in json.dumps(photos, ensure_ascii=False)
assert not {'goals', 'todos', 'catHint', 'coins', 'traces'} & photos[0]['scene']['life'].keys()
register(b)
others = b('/album')['entries']
assert len(others) == 1 and not any(others[0]['scene']['plots'])
assert b('/goal-archive')['entries'] == []
assert a('/wallet')['entries'][0]['balance'] == 47
print('通过：定点种植、跨账号隔离、每日单份快照、手动留念与余额')
