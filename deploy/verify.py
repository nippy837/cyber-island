"""在隔离实例创建四个临时账号，核验真实请求、试玩转入、奖励和相册隔离。"""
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
            if path in ('/register', '/login', '/logout'):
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
# 未成功执行过指令的会话仍可普通注册。
b('/trial', dict(type='BUY', value='boat', revision=0), (400,))
assert not b()['trial']
register(b)
others = b('/album')['entries']
assert len(others) == 1 and not any(others[0]['scene']['plots'])
assert b('/goal-archive')['entries'] == []
receipts = a('/wallet')['entries']
assert len(receipts) == 2 and receipts[0]['balance'] == 32
print('通过：定点种植、跨账号隔离、每日单份快照、手动留念与余额')


def live(kind, value='', allowed=(200,)):
    result = a('/life', dict(type=kind, value=value, revision=state['revision']), allowed)
    if result is not None:
        state.update(result)


# 试玩和账号岛一起播种，共用一次真实等待。试玩不能用普通账号接口或自报资产。
guest = client()
assert not guest()['trial']
guest('/action', dict(type='PICK_APPLE', revision=0, value='0'), (401,))
guest('/trial', dict(type='CHECK_IN', revision=0), (400,))
guest('/trial', dict(type='BUY', value='boat', revision=0, coins=999), (400,))
sow = dict(type='PLANT', plot=3, value='carrot', revision=0, coins=999)
trial = guest('/trial', sow)
assert trial['trial'] and trial['coins'] == 0 and 0 < trial['revision'] < 2**53

# 一轮真实的种菜、断线重读、成熟和并发收获，第一份菜享受一次速熟。
import time
assert state['farm']['beds'] == [None]
assert state['farm']['guide']
for vegetable, flower in [('carrot', 'daisy'), ('tomato', 'tulip'), ('pumpkin', 'sunflower')]:
    assert state['seeds'][vegetable]['vegetable']
    for field in ('seconds', 'reward', 'xp'):
        assert state['seeds'][vegetable][field] == state['seeds'][flower][field]
live('SOUP', allowed=(400,))
live('IRRIGATE', allowed=(400,))
live('GUIDE', 'skip')
assert not a()['farm']['guide']
live('GUIDE', 'start')
act('PLANT', 'carrot', plot=0, allowed=(400,))
act('PLANT', 'pumpkin', plot=4, allowed=(400,))
act('HARVEST', '3', allowed=(400,))
act('PLANT', 'carrot', plot=3)
bed = state['farm']['beds'][0]
assert bed['readyAt'] - state['serverTime'] == state['rules']['starterSeconds'] * 1000
assert bed == a()['farm']['beds'][0] and bed['kind'] == 'carrot'
act('PLANT', 'carrot', plot=3, allowed=(400,))
act('HARVEST', '3', allowed=(400,))
photo = a('/album', {})
assert photo['scene']['beds'] == [bed] and 'farm' not in photo['scene']
assert a('/album')['entries'][0]['scene']['beds'] == [bed]
assert all('produce' not in e['scene'] for e in a('/album')['entries'])
act('BUY', 'christmasSet')
act('BUY', 'christmasSet')
gifts = {'candyApple', 'candyCane', 'gingerbread', 'hollyBow', 'snowCape'}
assert set(state['owned']) == gifts and len(state['owned']) == 5 and state['coins'] == 32
assert set(a()['placed']) == {'candyApple', 'hollyBow', 'snowCape'}
act('TOGGLE', 'candyCane')
assert set(a()['placed']) == {'candyCane', 'hollyBow', 'snowCape'}
act('TOGGLE', 'gingerbread')
act('TOGGLE', 'candyApple')
assert set(a()['placed']) == {'candyApple', 'hollyBow', 'snowCape'}
act('BUY', 'candyApple', allowed=(400,))
state = a()
time.sleep(max(0, (bed['readyAt'] - state['serverTime']) / 1000) + .1)
payload = dict(type='HARVEST', value='3', revision=state['revision'])
with ThreadPoolExecutor(max_workers=2) as pool:
    results = list(pool.map(lambda _: a('/action', payload, (200, 400, 409)), range(2)))
assert sum(r is not None for r in results) == 1
state = a()
assert state['farm']['beds'] == [None] and state['farm']['produce'] == 1
assert state['life']['flowers'] == state['harvests'] == 0
assert (state['coins'], state['xp']) == (37, 12)
assert a('/wallet')['entries'][0]['reason'] == '收获蔬菜'
live('UPGRADE')
assert state['life']['houseLevel'] == 2 and state['coins'] == 32 and len(state['farm']['beds']) == 2
live('HOUSE', '1')
live('UPGRADE', allowed=(400,))
act('PLANT', 'carrot', plot=4)
assert state['farm']['beds'][1]['readyAt'] > state['serverTime'] + 8000
act('PLANT', 'tomato', plot=3)
assert [p['kind'] for p in state['farm']['beds']] == ['tomato', 'carrot']
bond = state['life']['bond']
live('SOUP')
live('SOUP', allowed=(400,))
state = a()
assert state['life']['bond'] == bond + 2 and state['farm']['produce'] == 0
assert state['life']['house'] == 1 and state['life']['houseLevel'] == 2
assert state['coins'] == 32 and state['xp'] == 12 and len(a('/wallet')['entries']) == 4
assert b()['farm']['beds'] == [None]
print('通过：首收计时、跨端读回、并发只入账一次、种植分区、相册、圣诞套装与换装、厨房和低阶外观')

# 空白旧窗口不能覆盖进行中的试玩。新会话即使恰好执行相同步数也不能承接过期指令。
outsider = client()
creds = dict(username='trial_' + secrets.token_hex(6), password=secrets.token_urlsafe(20))
transfer = dict(**creds, keepTrial=True, revision=trial['revision'])
assert outsider()['coins'] == 0 and not outsider()['trial']
outsider('/register', transfer, (409,))
other = outsider('/trial', sow)
assert other['revision'] != trial['revision']
outsider('/trial', dict(type='PICK_APPLE', value='0', revision=trial['revision']), (409,))
outsider('/register', transfer, (409,))
assert outsider()['coins'] == 0
guest('/register', dict(**creds, revision=0), (409,))
guest('/register', dict(**creds, revision=trial['revision']), (409,))
guest('/trial', dict(type='PICK_APPLE', value='0', revision=0), (409,))
for kind, value in [('PICK_APPLE', '1'), ('PET', ''), ('BUY', 'christmasSet'), ('HARVEST', '3')]:
    trial = guest('/trial', dict(type=kind, value=value, revision=trial['revision']))
harvested_at = trial['serverTime']
payload = dict(type='UPGRADE', revision=trial['revision'])
with ThreadPoolExecutor(max_workers=2) as pool:
    results = list(pool.map(lambda _: guest('/trial', payload, (200, 409)), range(2)))
assert sum(r is not None for r in results) == 1
trial = guest()
assert trial['life']['houseLevel'] == 2 and trial['farm']['produce'] == 1
trial = guest('/trial', dict(type='PLANT', plot=4, value='tomato', revision=trial['revision']))
assert guest()['life']['bond'] == 1 and trial['coins'] == 2
guest('/register', transfer, (409,))
transfer['revision'] = trial['revision']
guest('/register', {**transfer, 'username': 'x'}, (400,))
result = guest('/register', transfer)
assert not result['trial'] and result['coins'] == 2 and result['farm'] == trial['farm']
assert result['life']['bond'] == 1 and set(result['placed']) == set(trial['placed'])
receipts = guest('/wallet')['entries']
assert len(receipts) == 1 and receipts[0]['balance'] == 2
assert guest()['farm']['beds'] == trial['farm']['beds']
memories = guest('/diary?kind=MEMORY')['entries']
assert [e['at'] for e in memories if '第一次丰收' in e['text']] == [harvested_at]
assert sum('花园小屋' in e['text'] for e in memories) == 1
assert [e['text'] for e in guest('/diary?kind=DAILY')['entries']].count(trial['life']['catHint']) == 1
guest('/trial', dict(type='PET', revision=0), (400,))
outsider('/login', dict(**creds, revision=0), (409,))
restored = outsider('/login', dict(**creds, revision=other['revision']))
assert not restored['trial'] and restored['farm'] == trial['farm']
assert not outsider('/logout', {})['trial']
assert outsider('/login', creds)['coins'] == 2
print('通过：试玩隔离、旧窗口拦截、并发只扣一次、转入菜地服装与日记、登录不合并')


# 造型、衣橱及相册都通过真实 API 验证。只用本次创建的试玩与注册账号。
kitty = client()
home = kitty()
base = home['life']['catLook']
look = dict(base, body='mochi', fur='fluffy', length=98, fluff=92, roundness=84,
            coat='lilac', pattern='calico', face='wide', ears='fold', eyes='jade',
            eyeShape='bead', tail='curl', blush='soft', neck='rose')
assert home['life']['catStyles'] == [] and home['life']['voyage']['placement'] == 'window'
trial_mode = True


def play(kind, value='', invalid=False, **extras):
    endpoint = 'trial' if trial_mode else 'action' if kind in ('BUY', 'TOGGLE') else 'life'
    body = dict(type=kind, value=value, revision=home['revision'], **extras)
    saved = kitty('/' + endpoint, body, (400,) if invalid else (200,))
    if invalid:
        assert home['revision'] == kitty()['revision']
    else:
        home.update(saved)


def trip():
    return home['life']['voyage'].get('run')


def choose(card):
    assert card in trip()['choices']
    play('CHOOSE', card)


def resources():
    life = home['life']
    return (home['coins'], home['xp'], life['wood'], life['shells'], life['fish'], life['tank'])


for field, bad in (('fluff', -1), ('length', 101), ('body', 'other'), ('ears', ''), ('eyes', None)):
    play('CAT_LOOK', invalid=True, catLook={**look, field: bad})
play('CAT_LOOK', catLook={k: look[k] for k in ('coat', 'ears', 'eyes', 'pattern', 'tail')})
assert home['life']['catLook']['body'] == base['body']
play('BUY', 'christmasSet')
play('CAT_PIN', catLook=look, outfit=['crown'])
favorite = home['life']['catStyles'][0]
assert set(favorite['outfit']) == {'candyApple', 'hollyBow', 'snowCape'}
play('CAT_PIN', invalid=True, catLook=look)
play('TOGGLE', 'gingerbread')
play('CAT_APPLY', favorite['id'])
assert set(home['placed']) == set(favorite['outfit']) and home['life']['catLook'] == look
play('TANK_PLACE', 'dock', invalid=True)
play('FISH_FEED', 'clown', invalid=True)
play('VOYAGE', 'reef', invalid=True)
play('VOYAGE', 'tide')
play('CHOOSE', 'invite', invalid=True)
assert trip()['phase'] == 'gear' and len(set(trip()['choices'])) == 2
choose(trip()['choices'][0])
choose('shoal')
play('CHOOSE', 'invite', invalid=True)
choose('wait')
choose('feed')
assert trip()['trust'] == trip()['need']
fish = trip()['fish']
choose('invite')
assert trip()['cargo'] == [fish]
assert kitty()['life']['voyage']['run'] == trip()
play('LAND')
assert home['life']['tank'] == [fish] and home['xp'] == 2
play('FISH_FEED', fish)
assert home['life']['voyage']['bonds'][fish] == 15 and home['feedback'].count('+') == 2
play('TANK_PLACE', 'shelf')
play('VOYAGE', 'tide')
assert trip()['phase'] == 'gear' and not trip()['practice']
before = home['life']
account = dict(username='kit_' + secrets.token_hex(6), password=secrets.token_urlsafe(17))
home = kitty('/register', dict(**account, revision=home['revision'], keepTrial=True))
trial_mode = False
for key in ('catLook', 'catStyles', 'voyage', 'tank'):
    assert before[key] == home['life'][key], key
play('FISH_FEED', fish, invalid=True)
play('VOYAGE', 'tide', invalid=True)
play('TANK_PLACE', 'window')
shot = kitty('/album', {})
assert shot['scene']['life']['catLook'] == look
assert not {'voyage', 'catStyles'} & shot['scene']['life'].keys()
assert set(shot['scene']['placed']) == set(favorite['outfit'])
play('CAT_LOOK', catLook=base)
play('TOGGLE', 'gingerbread')
stored = next(row for row in kitty('/album')['entries'] if row['id'] == shot['id'])
assert stored['scene']['life']['catLook'] == look
assert stored['scene']['placed'] == shot['scene']['placed']
for n in range(home['rules']['styleLimit'] - 1):
    play('CAT_PIN', catLook=dict(look, length=n))
play('CAT_PIN', invalid=True, catLook=base)
play('CAT_APPLY', favorite['id'])
play('CAT_UNPIN', favorite['id'])
play('CAT_APPLY', favorite['id'], invalid=True)
assert home['life']['catLook'] == look
assert len(home['life']['catStyles']) == 5
person = next(person for person in kitty('/harbor', dict(host='', wave=True))['people']
              if person['username'] == account['username'])
assert person['avatar']['catLook'] == look and set(person['outfit']) == set(favorite['outfit'])
assert 'catStyles' not in json.dumps(person)
print('通过：造型组合、旧外观兼容、收藏与服装槽、海港可见性、拍照时的造型、试玩转入和养鱼进度')

# 不依赖抽到哪张牌，验证本趟每个可达阶段、主动返航、并发返航与畅游经济边界。
choose(trip()['choices'][0])
choose('deep')
while trip()['trust'] < trip()['need']:
    choose('feed')
choose('invite')
for _ in range(15):
    phase = trip()['phase']
    if phase == 'dock':
        break
    if phase == 'fish':
        choose('pass')
    elif phase == 'wreck':
        choose('safe')
    else:
        choose(trip()['choices'][-1])
run = trip()
assert run['step'] == home['rules']['voyageStops'] and run['relic'] and run['phase'] == 'dock'
xp = home['xp']
payload = dict(type='LAND', revision=home['revision'])
with ThreadPoolExecutor(max_workers=2) as pool:
    attempts = list(pool.map(lambda _: kitty('/life', payload, (200, 400, 409)), range(2)))
assert sum(a is not None for a in attempts) == 1
home = kitty()
assert not trip() and home['xp'] - xp == run['step'] * 2
assert home['life']['tank'] == [fish, *run['cargo']]
play('LAND', invalid=True)
balance = resources()
play('VOYAGE', 'tide')
assert trip()['practice']
choose(trip()['choices'][0])
choose('shoal')
choose('pass')
play('LAND')
assert balance == resources()
play('VOYAGE', 'wild', invalid=True)
again = client()('/login', account)
assert again['life']['catStyles'] == home['life']['catStyles']
assert again['life']['voyage'] == home['life']['voyage']
print('通过：鱼群信任、每日喂食、开局装备、途中补给、四站探险、返航只结算一次、畅游不重复发奖')
