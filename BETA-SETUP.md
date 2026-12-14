# Minhas Compras 6 — beta privado
Esta branch NÃO substitui o aplicativo atual. A versão pessoal preserva o Gemini e as listas existentes. A beta tem escopo separado /beta/.
## Ativação do proprietário
1. Adicionar Firebase ao projeto Google existente. Registrar app web, ativar Authentication e os provedores E-mail/senha e Google. Autorizar odairvieiradrive-source.github.io. Copiar apenas a configuração pública firebaseConfig (apiKey, projectId, authDomain, appId) para a variável de execução FIREBASE_WEB_CONFIG do Worker; não usar a chave Gemini.
2. Publicar o Worker com a binding AI e Durable Object FAMILIES (SQLite, migrations no Wrangler); manter secrets APP_TOKEN e GEMINI_API_KEY. Publicar branch /beta/ via Pages apenas após validação.
3. Primeiro login do proprietário pelo Google, verificado. No aparelho original, Minha conta > Vincular meu Gemini privado usa a autorização já salva uma vez. Importação explícita das listas antigas. Os demais recebem Qwen; sem API key.
4. Apple requer Apple Developer Program, Services ID e credencial OAuth; SMS requer Blaze e pode gerar cobrança. Deixar desativados até consentimento e configuração. Flags FIREBASE_APPLE_ENABLED e FIREBASE_PHONE_ENABLED somente após ativação.
## Testes antes da distribuição
Login e recuperação por e-mail, Google Safari e PWA; confirmar usuário A e B isolados, convite editor/viewer, revogação, dois aparelhos editando itens diferentes, perda de conexão, fila preservada, logout sem pendências, dados antigos intactos, preço e PDF. Conferir Qwen com etiquetas reais e medir tempo; não usar em compras sem conferência. Limite experimental 10 leituras/conta/dia, 50 globais/dia. Não é garantia de custo zero em plano pago; monitorar quota Cloudflare.
