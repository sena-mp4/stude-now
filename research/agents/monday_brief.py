from __future__ import annotations

import html
import json
import urllib.error
import urllib.request

from contracts import ResearchRunReport

_RESEND_ENDPOINT = "https://api.resend.com/emails"
_GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models"


def _status_badge(status: str) -> str:
    return {
        "changed": "MUDOU",
        "baseline": "BASELINE",
        "unchanged": "sem mudança",
        "blocked": "bloqueado",
        "error": "erro",
        "ok": "ok",
    }.get(status, status)


def render_monday_brief(report: ResearchRunReport, stude_plans_ref: str) -> str:
    date_label = report.ran_at[:10]
    lines: list[str] = [
        f"# Monday Brief — Research `stude.now` ({date_label})",
        "",
        f"- **Execução:** `{report.run_id}` · **Modo:** `{report.mode}` · **Mercado:** `{report.market}`",
        f"- **Referência `stude.now`:** {stude_plans_ref}",
        "- **Departamento:** Research (somente leitura · zero PII · custo R$ 0)",
        "",
    ]

    lines.append("## 1. Alertas de Pricing (Concorrentes)")
    lines.append("")
    if report.pricing and report.pricing.targets:
        changed = [t for t in report.pricing.targets if t.status == "changed"]
        if changed:
            lines.append(f"**{len(changed)} alteração(ões) detectada(s) desde o último snapshot:**")
            lines.append("")
            for item in changed:
                lines.append(f"### {item.name} (`{item.market}`) — {item.url}")
                for added in item.added_lines[:8]:
                    lines.append(f"- `+` {added}")
                for removed in item.removed_lines[:8]:
                    lines.append(f"- `-` {removed}")
                lines.append("")
        else:
            lines.append("Nenhuma alteração de preço/plano detectada desde o último snapshot.")
            lines.append("")

        lines.append("| Concorrente | Mercado | Status | Linhas de preço | Observação |")
        lines.append("| :--- | :--- | :--- | ---: | :--- |")
        for item in report.pricing.targets:
            lines.append(
                f"| [{item.name}]({item.url}) | `{item.market}` | {_status_badge(item.status)} | "
                f"{len(item.price_lines)} | {item.note} |"
            )
        lines.append("")
    else:
        lines.append("_Agente de pricing não executado nesta rodada._")
        lines.append("")

    lines.append("## 2. Radar de Reviews da Categoria (1–3★)")
    lines.append("")
    if report.reviews and report.reviews.competitors:
        lines.append(
            f"Coletadas **{report.reviews.total_fetched}** reviews públicas (**{report.reviews.total_new}** novas desde a última execução)."
        )
        lines.append("")
        lines.append("| App | Mercado | País | Nota média | Novas | Negativas (≤3★) | Principais dores |")
        lines.append("| :--- | :--- | :--- | ---: | ---: | ---: | :--- |")
        for comp in report.reviews.competitors:
            if comp.status != "ok":
                lines.append(
                    f"| {comp.name} | `{comp.market}` | `{comp.country}` | — | 0 | 0 | {_status_badge(comp.status)}: {comp.note} |"
                )
                continue
            pains = "; ".join(comp.top_themes) if comp.top_themes else "—"
            lines.append(
                f"| {comp.name} | `{comp.market}` | `{comp.country}` | {comp.avg_rating:.2f} | "
                f"{comp.new_count} | {comp.negative_count} | {pains} |"
            )
        lines.append("")

        quotes_added = 0
        quote_lines: list[str] = []
        for comp in report.reviews.competitors:
            for quote in comp.sample_complaints[:2]:
                if quotes_added >= 8:
                    break
                quote_lines.append(f"- **{comp.name} (`{comp.country}`):** {quote}")
                quotes_added += 1
        if quote_lines:
            lines.append("### Citações úteis para hooks e produto (anonimizadas)")
            lines.append("")
            lines.extend(quote_lines)
            lines.append("")
    else:
        lines.append("_Agente de reviews não executado nesta rodada._")
        lines.append("")

    lines.append("## 3. O que Estudantes Pedem (Oportunidades Produto & Conteúdo)")
    lines.append("")
    if report.requests:
        active_themes = [t for t in report.requests.themes if t.mention_count > 0]
        if active_themes:
            lines.append("| Tema | Menções | Negativas (≤3★) | Concorrentes | Ângulo `stude.now` |")
            lines.append("| :--- | ---: | ---: | :--- | :--- |")
            for theme in active_themes:
                comps = ", ".join(theme.competitors_affected) if theme.competitors_affected else "—"
                lines.append(
                    f"| {theme.label} | {theme.mention_count} | {theme.negative_mentions} | "
                    f"{comps} | {theme.stude_angle} |"
                )
            lines.append("")
            for theme in active_themes[:3]:
                if theme.sample_quotes:
                    lines.append(f"**Evidências — {theme.label}:**")
                    for quote in theme.sample_quotes[:2]:
                        lines.append(f"- {quote}")
                    lines.append("")
        else:
            lines.append("Nenhum tema de dor ou pedido casou com as reviews desta execução.")
            lines.append("")

        snap = report.requests.internal_snapshot
        lines.append("### Pulso interno `stude.now` (contadores agregados, zero PII)")
        lines.append("")
        if snap.available:
            mat_summary = ", ".join(f"{k}: {v}" for k, v in snap.materials_by_kind.items())
            lines.append(
                f"- **Perfis:** {snap.profiles_total} · **Turmas:** {snap.classes_total} · "
                f"**Questões:** {snap.questions_total} · **Pagamentos pagos:** {snap.paid_events_total}"
            )
            lines.append(f"- **Materiais por formato:** {mat_summary or '—'}")
        else:
            lines.append(f"- _{snap.note or 'Indisponível nesta execução.'}_")
        lines.append("")
    else:
        lines.append("_Agente de requests não executado nesta rodada._")
        lines.append("")

    if report.gemini_synthesis:
        lines.append("## 4. Síntese Executiva (Gemini)")
        lines.append("")
        lines.append(report.gemini_synthesis.strip())
        lines.append("")

    section_num = 5 if report.gemini_synthesis else 4
    lines.append(f"## {section_num}. Saúde da Coleta")
    lines.append("")
    if report.pricing:
        p_ok = sum(1 for t in report.pricing.targets if t.status in ("baseline", "unchanged", "changed"))
        lines.append(
            f"- **Pricing:** {p_ok} OK · {report.pricing.changed_count} mudaram · "
            f"{report.pricing.blocked_count} bloqueados · {report.pricing.error_count} erros"
        )
    if report.reviews:
        r_ok = sum(1 for c in report.reviews.competitors if c.status == "ok")
        r_blk = sum(1 for c in report.reviews.competitors if c.status == "blocked")
        r_err = sum(1 for c in report.reviews.competitors if c.status == "error")
        lines.append(f"- **Reviews:** {r_ok} OK · {r_blk} bloqueados · {r_err} erros")
    lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def synthesize_with_gemini(report: ResearchRunReport, api_key: str, model: str) -> str | None:
    if not api_key:
        return None
    compact = {
        "market": report.market,
        "pricing_changes": [
            {
                "name": t.name,
                "added": t.added_lines[:5],
                "removed": t.removed_lines[:5],
            }
            for t in (report.pricing.targets if report.pricing else [])
            if t.status == "changed"
        ],
        "top_themes": [
            {
                "label": th.label,
                "mentions": th.mention_count,
                "neg": th.negative_mentions,
                "angle": th.stude_angle,
                "quote": th.sample_quotes[0] if th.sample_quotes else "",
            }
            for th in (report.requests.themes if report.requests else [])[:5]
            if th.mention_count > 0
        ],
    }
    compact_json = json.dumps(compact, ensure_ascii=False)[:3800]
    prompt = (
        "Você é o analista de Research do stude.now (app universitário de revisão ativa com FSRS, "
        "CaptureBox PDF/foto/áudio/nota, link de turma e exportação Anki). "
        "Com base apenas neste JSON compacto, escreva exatamente 3 bullets curtos em português "
        "com ações práticas para produto ou conteúdo nesta semana. Sem introdução nem encerramento.\n\n"
        f"{compact_json}"
    )
    url = f"{_GEMINI_BASE}/{model}:generateContent?key={api_key}"
    body = json.dumps(
        {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.2, "maxOutputTokens": 400},
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=body,
        method="POST",
        headers={"Content-Type": "application/json"},
    )
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        parts = (((data.get("candidates") or [{}])[0]).get("content") or {}).get("parts") or []
        text = "".join(str(p.get("text") or "") for p in parts).strip()
        return text or None
    except (urllib.error.URLError, TimeoutError, ValueError, KeyError):
        return None


def send_brief_email(
    markdown: str,
    *,
    to_email: str,
    api_key: str,
    from_email: str,
    date_label: str,
) -> bool:
    if not to_email or not api_key:
        return False
    escaped = html.escape(markdown)
    html_body = (
        "<!doctype html><html lang='pt-BR'><body style='font-family:sans-serif;padding:16px;'>"
        f"<pre style='white-space:pre-wrap;font-size:13px;line-height:1.5;'>{escaped}</pre>"
        "</body></html>"
    )
    payload = json.dumps(
        {
            "from": from_email,
            "to": [to_email],
            "subject": f"Monday Brief — Research stude.now ({date_label})",
            "text": markdown,
            "html": html_body,
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        _RESEND_ENDPOINT,
        data=payload,
        method="POST",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return 200 <= resp.status < 300
    except (urllib.error.URLError, TimeoutError, OSError):
        return False
