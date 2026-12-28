# Guia de Setup de Criador — `stude.now`

Guia prático baseado no padrão `@remonbiz` (`DhEkQjXOGh5`) para gravações ocasionais com rosto do fundador, mantendo pelo menos 80% da operação de marketing em formato faceless.

---

## 1. Quando aparecer vs. quando ficar faceless

| Tipo de vídeo | Formato | Motivo |
|---|---|---|
| Dicas diárias de prova, 80 slides às 23:40, foto da lousa | **Faceless (80%+)** | Escala em múltiplas contas de persona (`pt-BR` até `hi`) sem depender de agenda de gravação. |
| Explicação de decisão de produto (*"Por que a Home só tem uma caixa?"*) | **Rosto do fundador (15–20%)** | Cria confiança humana na marca e mostra que existe alguém real mantendo o produto. |
| Prova de uso em 15–30s com microfone na mão (`@chris.raroque`) | **Rosto + tela do celular** | Funciona bem em contas principais de fundador e em anúncios de retargeting leve. |

---

## 2. Câmera, enquadramento e mesa (custo zero ou mínimo)

- **Câmera:** Celular na vertical (`1080×1920`, `30 fps` ou `60 fps`), câmera traseira sempre que possível para nitidez superior à frontal. Travar exposição e foco tocando no rosto antes de apertar REC.
- **Altura dos olhos:** Apoiar o celular em livros ou tripé simples até a lente ficar na altura dos olhos. Evitar câmera olhando de baixo para cima sobre o notebook.
- **Enquadramento 9:16:** Cabeça entre `18%` e `35%` da altura da tela, deixando o terço central/inferior livre para o card de UI do `stude.now` e legendas dentro da zona segura (`top >= 300px`, `bottom >= 430px`, `right >= 220px`).
- **Cenário fixo:** A mesa de trabalho ou estudo real (notebook fechado ou com a `CaptureBox` aberta ao fundo, caderno, luminária). Seguir a regra do `@floofysocials`: um lugar fixo ajuda o feed a reconhecer seus vídeos em 1 segundo.
- **Luz:** Sentar de frente ou a 45 graus para uma janela durante o dia, ou usar uma única luminária de mesa quente atrás do monitor com difusor de papel vegetal para tirar sombra dura. Nunca gravar com janela aberta atrás das costas.

---

## 3. Cadeia de áudio e entrega (`-14 LUFS`, 155–175 WPM)

- **Captação limpa:** Lapela simples ou microfone USB perto do queixo (`15–20 cm`), fora do eixo direto do sopro para evitar estalo em `p` e `b`. Em quarto com eco, gravar perto de cortina, sofá ou estante de livros.
- **Ritmo de fala:** Mirar entre **155 e 175 palavras por minuto**. Cortar pausas mortas entre frases (`> 0,25s`) na edição antes de gerar legendas.
- **Normalização padrão (`-14 LUFS`):** Antes de publicar, normalizar a faixa final com `ffmpeg` para não perder volume no feed nem clipar no celular:

```bash
ffmpeg -i raw_clip.mp4 -af "loudnorm=I=-14:TP=-1.0:LRA=11" -c:v copy -c:a aac -b:a 192k final_clip.mp4
```

- **Trilha:** Quando houver música lo-fi ou pulso eletrônico de fundo, manter em `-20 dB` abaixo da voz.

---

## 4. Fluxo de gravação em lote (hooks de 30s)

Em vez de montar cenário toda vez que tiver uma ideia, grave **6 a 10 ganchos em 25 minutos** numa única sessão semanal:

1. **Separar 10 ganchos prontos** de `marketing/automations/hooks-catalog.json` (3s cada na abertura).
2. **Gravar só os primeiros 3–5 segundos em câmera** (variando energia, posição do notebook ou papel na mão).
3. **Acoplar a demo faceless do app** gravada diretamente no navegador em `https://estudo-sistema.estudo-sistema.workers.dev` (ou renderizada com `template-base.html` / `template-faceless-retro.html`).
4. **Exportar versões limpas** sem marca d'água de rede social antes de subir no TikTok, Reels e Shorts.

---

## 5. Guardrails de LGPD e propriedade intelectual durante gravações

- **Zero dados reais de alunos ou pacientes:** Nunca filmar tela com nome completo, e-mail, CPF, prontuário médico ou foto de paciente ao demonstrar a aba `Foto`, `PDF` ou `/conta`. Use exclusivamente textos e PDFs sintéticos ou de aula pública genérica.
- **Zero ativos ou marcas de terceiros:** Nunca mostrar o app do Duolingo, coruja verde, `Feather Bold`, `DIN Round` ou telas de concorrentes como identidade do `stude.now`. Use apenas o mascote geométrico `Brio`, a paleta `#FBF8F1` / `#158A43` e capturas reais do próprio `stude.now`.
- **Conferência de saída:** Checar sempre se `/privacidade` e `/termos` estão visíveis quando gravar o fluxo completo a partir de `/` ou `/conta`.
