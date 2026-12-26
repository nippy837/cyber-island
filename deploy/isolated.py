"""隔离测试客户端，只连接本机，禁用系统代理和重定向。"""
import json
import re
from http.cookiejar import CookieJar
from urllib import error, request


class LocalOnly(request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError('验证请求不允许重定向')


def client(port=8080):
    base = f"http://127.0.0.1:{int(port)}/api/island"
    browser = request.build_opener(request.ProxyHandler({}), LocalOnly(), request.HTTPCookieProcessor(CookieJar()))
    context = 'guest'

    def api(path='', data=None, allowed=(200,)):
        nonlocal context
        headers = {'X-Island-Context': context, 'Content-Type': 'application/json', 'X-Request-Id': 'client-id'}
        body = None if data is None else json.dumps(data).encode()
        try:
            response = browser.open(request.Request(base + path, body, headers), timeout=12)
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
