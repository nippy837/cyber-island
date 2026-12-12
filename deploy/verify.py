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


def check_home(data):
    assert not {'todos', 'completedToday', 'streak'} & data.keys()
    assert not {'todo', 'goal'} & data['rules'].keys()
    assert not {'goals', 'rememberedActivity'} & data['life'].keys()


a, b = client(), client()
preview = a()
assert preview['xp'] == 0
check_home(preview)
a('/album', allowed=(401,))
state = register(a)
check_home(state)
rules = state['rules']
assert (state['coins'], state['xp'], state['level']) == (0, 0, 1)
assert len(a('/album')['entries']) == 1


def check_retired_actions():
    # 旧页面的请求无法再创建任务、手动推进树龄或领取奖励。
    assert state['life']['treeDays'] == 1 and state['life']['treeTarget'] == 7
    a('/history?date=' + state['today'], allowed=(404,))
    for kind in ('ADD_TODO', 'LINK_GOAL', 'COMPLETE_TODO', 'DELETE_TODO'):
        a('/action', dict(type=kind, value='私人读书计划', revision=state['revision']), (400,))
    for kind in ('ADD_GOAL', 'CHECK_GOAL', 'REMOVE_GOAL'):
        value = '私人读书计划' if kind == 'ADD_GOAL' else 'retired'
        a('/life', dict(type=kind, value=value, extra='study,7', revision=state['revision']), (400,))

    saved = a()
    check_home(saved)
    for key in ('coins', 'xp', 'collection', 'claimed'):
        assert saved[key] == state[key], key
    for key in ('treeDays', 'treeTarget', 'archivedGoals', 'wood'):
        assert saved['life'][key] == state['life'][key], key
    assert a('/wallet')['entries'] == []
    return saved


def act(kind, value='', allowed=(200,), **fields):
    body = dict(type=kind, value=value, revision=state['revision'], **fields)
    result = a('/action', body, allowed)
    if result is not None:
        assert not {'todos', 'completedToday', 'streak'} & result.keys()
        state.update(result)


state = check_retired_actions()
act('CHECK_IN')
act('CHECK_IN', allowed=(400,))
payload = dict(type='PICK_APPLE', value='0', revision=state['revision'])
with ThreadPoolExecutor(max_workers=2) as pool:
    results = list(pool.map(lambda _: a('/action', payload, (200, 400, 409)), range(2)))
assert sum(r is not None for r in results) == 1
state = a()
check_home(state)
assert (state['coins'], state['xp']) == (32, 11)
assert state['claimed'] and state['appleReadyAt'][0] > state['serverTime']
assert sum(t > state['serverTime'] for t in state['appleReadyAt']) == 1
assert state['life']['treeDays'] == 1
assert rules['daily']['xp'] + rules['apple']['xp'] == state['xp']
assert rules['daily']['coins'] + rules['apple']['coins'] == state['coins']
assert rules['prices']['boat'] == 150 and state['seeds']['sunflower']['reward'] == 70
print('通过：账号、旧接口停用、纪念树自然生长、签到与并发采摘只结算一次')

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
receipts = a('/wallet')['entries']
assert len(receipts) == 2 and receipts[0]['balance'] == 32
print('通过：定点种植、跨账号隔离、每日单份快照、手动留念与余额')
