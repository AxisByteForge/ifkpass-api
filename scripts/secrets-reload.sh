#!/usr/bin/env bash
# A Lambda lê os segredos só ao iniciar uma instância. Depois de mudar um
# parâmetro no Parameter Store, isto força instâncias novas (altera uma
# variável inofensiva, SECRETS_VERSION) — sem rebuild nem deploy do CDK.
set -euo pipefail
FN=kentouryukaipass-api
VARS=$(aws lambda get-function-configuration --function-name "$FN" --query 'Environment.Variables' --output json)
NEW=$(echo "$VARS" | python3 -c 'import json,sys,time; v=json.load(sys.stdin); v["SECRETS_VERSION"]=str(int(time.time())); print(json.dumps({"Variables": v}))')
aws lambda update-function-configuration --function-name "$FN" --environment "$NEW" --query 'LastUpdateStatus' --output text >/dev/null
aws lambda wait function-updated --function-name "$FN"
echo "Lambda reiniciada: os próximos pedidos já usam os segredos atuais."
