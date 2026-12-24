import json
import re
from typing import Any, Dict, Optional

LEGACY_GRAMMAR_TOPIC_ALIASES: Dict[str, Dict[str, set]] = {
    "6": {
        "3": {"Present Continuous for Future"},
        "5": {"Superlative Adjectives & Modal Verbs (Must/Mustn't)"},
        "6": {"Modal Verbs (Should/Shouldn't)"},
        "7": {"Conjunctions (And/But/Although)"},
        "9": {"Possessive Pronouns"},
        "10": {"Future Simple (Will / Won't)"},
        "11": {"First Conditional (If + Present Simple, Will + V)"},
        "12": {"Superlatives of Short/Long Adjectives"},
    },
    "7": {
        "2": {"Simple Sentences & Compound Sentences"},
        "3": {"Past Simple & Present Perfect"},
        "5": {"Countable/Uncountable Nouns & Quantifiers (Some/Any)"},
        "7": {"It indicating distance & Used to"},
        "8": {"Connectors (Although/Though/However/In spite of)"},
        "9": {"Adverbial Clauses"},
        "10": {"Future Continuous & Passive Voice"},
        "11": {"Future Possibility (May/Might)"},
        "12": {"Articles (A/An/The) & Zero Article"},
    },
    "8": {
        "1": {"Verbs of Liking + Gerunds", "Verbs of Liking + Gerunds / To-infinitives"},
        "2": {"Comparative Adverbs"},
        "3": {"Simple, Compound, and Complex Sentences"},
        "4": {"Articles & Questions words", "Articles", "Questions words"},
        "5": {"Modal Verbs (Must, Have to, Should)"},
        "6": {"Future Tenses Review"},
        "7": {"Complex Sentences with Adverb Clauses"},
        "8": {"Adverbs of Frequency & Present Simple for Timetables"},
        "9": {"Past Continuous & Past Simple with When/While"},
        "10": {"Prepositions & Possessive Pronouns"},
    },
    "9": {
        "2": {"Comparison of Adjectives and Adverbs"},
        "3": {"Modal Verbs in First Conditional"},
        "4": {
            "Used to & Expressing Wishes in the Present",
            "Used to & Expressing Wishes in the Present , Expressing Wishes in the Present",
            "Used to",
            "Expressing Wishes in the Present",
        },
        "5": {"Present Perfect vs Past Simple"},
        "6": {"Past Continuous & Adverbs", "Past Continuous"},
        "7": {"Passive Voice with Modal Verbs"},
        "8": {"Compound Nouns & Defining Relative Clauses", "Defining Relative Clauses"},
        "9": {"Conditional Sentences Type 2"},
        "10": {"Relative Clauses (Defining & Non-defining)"},
        "11": {"Relative Pronouns & Adverbs"},
        "12": {"Review of Tenses & Modals"},
    },
}


def _parse_cfg(raw_config: Any) -> Optional[Dict[str, Any]]:
    if not raw_config:
        return None
    if isinstance(raw_config, dict):
        return raw_config
    if isinstance(raw_config, str):
        try:
            parsed = json.loads(raw_config)
            return parsed if isinstance(parsed, dict) else None
        except Exception:
            return None
    return None


def normalize_legacy_session_grammar_topics(conn) -> int:
    """Normalizes legacy misaligned grammar_topic entries in class_sessions to the Global Success curriculum."""
    try:
        from config.unit_config import DEFAULT_UNIT_DATA
    except Exception:
        return 0

    cursor = conn.cursor()
    try:
        cursor.execute("""
            SELECT s.id, cl.grade, s.test_config_json
            FROM class_sessions s
            LEFT JOIN classes cl ON s.class_id = cl.id
            WHERE s.test_config_json IS NOT NULL AND TRIM(s.test_config_json) != ''
        """)
        rows = [dict(r) for r in cursor.fetchall()]
    except Exception:
        return 0

    updated = 0
    for r in rows:
        grade_raw = str(r.get("grade") or "")
        m = re.search(r'(1[0-2]|[6-9])', grade_raw)
        g_key = m.group(1) if m else "8"
        g_units = DEFAULT_UNIT_DATA.get(g_key, {})

        cfg = _parse_cfg(r.get("test_config_json"))
        if not cfg:
            continue

        changed = False
        for chk_key in ("check_1", "check_2"):
            chk = cfg.get(chk_key)
            if not isinstance(chk, dict):
                continue
            units = chk.get("units") or []
            u_nums = []
            for u in units:
                um = re.search(r'(\d+)', str(u))
                if um and um.group(1) in g_units:
                    u_nums.append(um.group(1))
            if not u_nums:
                continue

            expected_topic = " , ".join(g_units[un]["name"] for un in u_nums if un in g_units)
            if not chk.get("topic"):
                chk["topic"] = expected_topic
                changed = True

            cur_gt = str(chk.get("grammar_topic") or "").strip()
            first_u = u_nums[0]
            official_gt = g_units[first_u]["grammar"]
            legacy_set = LEGACY_GRAMMAR_TOPIC_ALIASES.get(g_key, {}).get(first_u, set())

            if cur_gt in legacy_set or (not cur_gt and chk.get("skill") == "grammar"):
                if cur_gt != official_gt:
                    chk["grammar_topic"] = official_gt
                    changed = True

        if changed:
            new_json = json.dumps(cfg, ensure_ascii=False)
            cursor.execute("UPDATE class_sessions SET test_config_json = ? WHERE id = ?", (new_json, r["id"]))
            updated += 1

    if updated > 0:
        conn.commit()
    return updated
