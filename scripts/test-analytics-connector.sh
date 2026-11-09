#!/usr/bin/env bash
# Runs against a new SQLite database and the real Analytics HTTP server.
set -euo pipefail
analytics_dir="$(cd "${1:?Informe a pasta do repositório metric-analytics}" && pwd)"
gestor_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
test_dir="$(mktemp -d)"
test_server_pid=''
cleanup() {
  if [[ -n "$test_server_pid" ]]; then kill "$test_server_pid" 2>/dev/null || true; wait "$test_server_pid" 2>/dev/null || true; fi
  rm -rf -- "$test_dir"
}
trap cleanup EXIT
export ANALYTICS_DB="$test_dir/connector-test.sqlite"
export ANALYTICS_LOCAL_TEST_DB="$ANALYTICS_DB"
unset ANALYTICS_ENV ANALYTICS_DEMO
export PYTHONPATH="$analytics_dir"
python3 - <<'PY'
from app import db
db.init()
with db.connect() as c:
    for ix, (company, product) in enumerate([('a'*32, 'c'*32), ('b'*32, 'd'*32)], 1):
        db.insert(c, 'companies', {'id': company, 'name': f'Empresa Fictícia {ix}',
                                  'city': 'Pindamonhangaba', 'segment': 'Lanchonete'})
        db.insert(c, 'products', {'id': product, 'company_id': company, 'name': 'Lanche fictício',
                                 'category': 'Testes', 'price_cents': 1250})
PY
test_port="$(python3 -c 'import socket; s=socket.socket(); s.bind(("127.0.0.1",0)); print(s.getsockname()[1])')"
python3 "$analytics_dir/server.py" --host 127.0.0.1 --port "$test_port" >"$test_dir/server.log" 2>&1 &
test_server_pid=$!
export ANALYTICS_LOCAL_TEST_URL="http://127.0.0.1:$test_port"
for attempt in {1..50}; do
  if curl -fsS "$ANALYTICS_LOCAL_TEST_URL/api/status" >/dev/null 2>&1; then break; fi
  if ! kill -0 "$test_server_pid" 2>/dev/null; then cat "$test_dir/server.log"; exit 1; fi
  sleep 0.1
done
curl -fsS "$ANALYTICS_LOCAL_TEST_URL/api/status" >/dev/null
node --test "$gestor_dir/tests/analytics-connector.test.mjs"
python3 - <<'PY'
from app import db
with db.connect() as c:
    result = c.execute("""
        select o.company_id, count(distinct o.id), count(distinct e.id),
               sum(i.quantity*i.unit_price_cents)
        from orders o join order_items i on i.order_id=o.id
        join events e on e.order_id=o.id and e.company_id=o.company_id
        where o.status='test'
        group by o.company_id order by o.company_id
    """).fetchall()
    assert [tuple(row) for row in result] == [('a'*32, 1, 1, 2500), ('b'*32, 1, 1, 2500)]
    print('Conciliação dos testes: 1 pedido, 1 evento e 2500 centavos por empresa; sem duplicação.')
PY
