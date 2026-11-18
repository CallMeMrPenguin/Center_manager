import json
import math
import re
from typing import Dict, Any, List, Optional
from datetime import datetime


def parse_grammar_topics(raw_gt: str) -> List[str]:
    """Extracts distinct grammar topics without breaking compound names or parenthetical lists."""
    if not raw_gt:
        return []
    parts = re.split(r'\s*&\s*|\s+,\s+|[\n\r]+', raw_gt)
    seen = set()
    deduped = []
    for p in parts:
        clean = re.sub(r'^[,\s]+|[,\s]+$', '', p).strip()
        low = clean.lower()
        if clean and low not in seen:
            seen.add(low)
            deduped.append(clean)
    return deduped


def init_skill_mastery_db(conn):
    """Initializes skill mastery database schema and ensures test_config_json column on class_sessions."""
    cursor = conn.cursor()

    # 1. Ensure test_config_json column exists on class_sessions
    try:
        cursor.execute("ALTER TABLE class_sessions ADD COLUMN test_config_json TEXT DEFAULT NULL")
    except Exception:
        pass

    # 2. Create skill_mastery table for persistent mastery tracking
    try:
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS skill_mastery (
            id SERIAL PRIMARY KEY,
            student_id BIGINT REFERENCES students(id) ON DELETE CASCADE,
            class_id   BIGINT REFERENCES classes(id)  ON DELETE CASCADE,
            skill      TEXT NOT NULL,
            unit_key   TEXT NOT NULL,
            ema_score  REAL,
            last_score REAL,
            test_count INTEGER DEFAULT 0,
            mastery_status TEXT,
            last_tested TEXT,
            updated_at TIMESTAMPTZ DEFAULT NOW(),
            UNIQUE(student_id, class_id, skill, unit_key)
        );
        """)
    except Exception:
        cursor.execute("""
        CREATE TABLE IF NOT EXISTS skill_mastery (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id INTEGER REFERENCES students(id) ON DELETE CASCADE,
            class_id   INTEGER REFERENCES classes(id)  ON DELETE CASCADE,
            skill      TEXT NOT NULL,
            unit_key   TEXT NOT NULL,
            ema_score  REAL,
            last_score REAL,
            test_count INTEGER DEFAULT 0,
            mastery_status TEXT,
            last_tested TEXT,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE(student_id, class_id, skill, unit_key)
        );
        """)

    try:
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_skill_mastery_class_student ON skill_mastery(class_id, student_id);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_skill_mastery_unit ON skill_mastery(skill, unit_key);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_cag_class_date ON class_attendance_grades(class_id, date);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_cs_class_date ON class_sessions(class_id, date);")
        conn.commit()
    except Exception:
        pass


def parse_test_config(raw_config: Any) -> Optional[Dict[str, Any]]:
    """Safely parse test_config_json into a normalized dictionary."""
    if not raw_config:
        return None
    if isinstance(raw_config, dict):
        return raw_config
    if isinstance(raw_config, str):
        try:
            parsed = json.loads(raw_config)
            if isinstance(parsed, dict):
                return parsed
        except Exception:
            return None
    return None


def trunc_1_dec(val: Optional[float]) -> float:
    """Strictly truncates to 1 decimal place without rounding up or down (Rule 17)."""
    if val is None or math.isnan(val):
        return 0.0
    return math.floor(float(val) * 10.0) / 10.0


def calculate_ema(scores: List[float], alpha: float = 0.30) -> float:
    """Calculates exponential moving average on chronological score list (alpha = 0.30)."""
    if not scores:
        return 0.0
    ema = scores[0]
    for s in scores[1:]:
        ema = alpha * s + (1.0 - alpha) * ema
    return trunc_1_dec(ema)


def evaluate_mastery_timeline(scores: List[float], alpha: float = 0.30) -> Dict[str, Any]:
    """
    Evaluates mastery status across chronological score timeline with true historical regression tracking:
    - 'mastered': EMA >= 8.0 AND test_count >= 2 AND last_score >= 6.8
    - 'regressed': was ever in 'mastered' status previously, but last_score < 6.0 or current EMA < 7.0
    - 'partial': EMA >= 6.5 OR (test_count == 1 AND last_score >= 7.0)
    - 'not_yet': EMA < 6.5 (needs reinforcement)
    """
    if not scores:
        return {
            "ema_score": 0.0,
            "last_score": 0.0,
            "test_count": 0,
            "mastery_status": "not_yet",
            "was_ever_mastered": False,
        }

    running_ema = scores[0]
    was_ever_mastered = False

    for i, s in enumerate(scores):
        if i > 0:
            running_ema = alpha * s + (1.0 - alpha) * running_ema
        cnt = i + 1
        if cnt >= 2 and running_ema >= 8.0 and s >= 6.8:
            was_ever_mastered = True

    final_ema = trunc_1_dec(running_ema)
    last_score = trunc_1_dec(scores[-1])
    test_cnt = len(scores)

    if test_cnt >= 2 and final_ema >= 8.0 and last_score >= 6.8:
        status = "mastered"
    elif was_ever_mastered and (last_score < 6.0 or final_ema < 7.0):
        status = "regressed"
    elif final_ema >= 6.5 or (test_cnt == 1 and last_score >= 7.0):
        status = "partial"
    else:
        status = "not_yet"

    return {
        "ema_score": final_ema,
        "last_score": last_score,
        "test_count": test_cnt,
        "mastery_status": status,
        "was_ever_mastered": was_ever_mastered,
    }


def evaluate_mastery_status(ema_score: float, test_count: int, last_score: float, was_ever_mastered: bool = False) -> str:
    """Helper for evaluate_mastery_status fallback."""
    if test_count >= 2 and ema_score >= 8.0 and last_score >= 6.8:
        return "mastered"
    if was_ever_mastered and (last_score < 6.0 or ema_score < 7.0):
        return "regressed"
    if ema_score >= 6.5 or (test_count == 1 and last_score >= 7.0):
        return "partial"
    return "not_yet"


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


def normalize_legacy_session_grammar_topics(conn) -> int:
    """Normalizes any legacy misaligned grammar_topic entries in class_sessions to the official Global Success curriculum."""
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

        cfg = parse_test_config(r.get("test_config_json"))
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


def compute_skill_mastery_from_records(conn, class_id: Optional[int] = None, student_id: Optional[int] = None) -> List[Dict[str, Any]]:
    """
    Scans class_sessions with test_config_json and matching attendance grades
    to compute and persist mastery records in the skill_mastery table.
    """
    normalize_legacy_session_grammar_topics(conn)
    cursor = conn.cursor()

    # Query sessions that have test_config_json
    session_query = """
        SELECT id, class_id, date, test_config_json
        FROM class_sessions
        WHERE test_config_json IS NOT NULL AND TRIM(test_config_json) != ''
    """
    params = []
    if class_id:
        session_query += " AND class_id = ?"
        params.append(class_id)
    session_query += " ORDER BY date ASC"

    cursor.execute(session_query, params)
    sessions = [dict(r) for r in cursor.fetchall()]

    if not sessions:
        return []

    # Map (class_id, date) -> test_config
    session_config_map: Dict[tuple, Dict[str, Any]] = {}
    for s in sessions:
        cfg = parse_test_config(s.get("test_config_json"))
        if cfg:
            session_config_map[(s["class_id"], s["date"])] = cfg

    # Fetch attendance grades for these sessions
    grade_query = """
        SELECT ag.class_id, ag.student_id, ag.date, ag.check_1, ag.check_2, ag.homework, ag.status,
               s.full_name as student_name, s.nickname, c.class_name
        FROM class_attendance_grades ag
        JOIN students s ON ag.student_id = s.id
        JOIN classes c ON ag.class_id = c.id
        WHERE ag.status = 'Có mặt'
    """
    grade_params = []
    if class_id:
        grade_query += " AND ag.class_id = ?"
        grade_params.append(class_id)
    if student_id:
        grade_query += " AND ag.student_id = ?"
        grade_params.append(student_id)
    grade_query += " ORDER BY ag.date ASC"

    cursor.execute(grade_query, grade_params)
    grades = [dict(r) for r in cursor.fetchall()]

    # Collect chronological scores per (student_id, class_id, skill, unit_key)
    student_unit_series: Dict[tuple, List[tuple]] = {}

    for g in grades:
        cid = g["class_id"]
        sid = g["student_id"]
        dt = g["date"]
        cfg = session_config_map.get((cid, dt))
        if not cfg:
            continue

        c1_score = float(g.get("check_1") or 0.0) if g.get("check_1") is not None else None
        c2_score = float(g.get("check_2") or 0.0) if g.get("check_2") is not None else None

        # Process Check 1 and Check 2 separately
        for chk_key, score_val in [("check_1", c1_score), ("check_2", c2_score)]:
            if score_val is None or score_val <= 0:
                continue
            c_cfg = cfg.get(chk_key) or {}
            if not c_cfg:
                continue

            skill = c_cfg.get("skill") or ("grammar" if chk_key == "check_2" else "vocab")
            units = c_cfg.get("units") or []
            raw_gt = str(c_cfg.get("grammar_topic") or "").strip()
            topic = str(c_cfg.get("topic") or "").strip()

            target_keys = []
            if skill == "grammar":
                gt_topics = parse_grammar_topics(raw_gt)
                if not gt_topics and topic and topic != "Luyện đề tổng hợp":
                    gt_topics = parse_grammar_topics(topic)

                if units:
                    for u in units:
                        clean_u = str(u).strip()
                        if not clean_u:
                            continue
                        if gt_topics:
                            for t in gt_topics:
                                target_keys.append(f"{clean_u}: {t}")
                        else:
                            target_keys.append(clean_u)
                elif gt_topics:
                    for t in gt_topics:
                        target_keys.append(t)
                else:
                    target_keys.append("Chung")
            else:
                if units:
                    target_keys.extend([str(u).strip() for u in units if str(u).strip()])
                elif topic:
                    target_keys.append(topic)
                else:
                    target_keys.append("Chung")

            for clean_key in target_keys:
                if clean_key:
                    k = (sid, cid, skill, clean_key)
                    student_unit_series.setdefault(k, []).append((dt, score_val))

    # Compute and persist in skill_mastery table
    now_str = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    mastery_records = []
    batch_params = []

    for (sid, cid, skill, unit_key), series in student_unit_series.items():
        series.sort(key=lambda x: x[0])
        scores = [item[1] for item in series]
        last_date = series[-1][0]

        eval_res = evaluate_mastery_timeline(scores, alpha=0.30)
        ema = eval_res["ema_score"]
        last_score = eval_res["last_score"]
        test_cnt = eval_res["test_count"]
        status = eval_res["mastery_status"]

        batch_params.append((sid, cid, skill, unit_key, ema, last_score, test_cnt, status, last_date, now_str))
        mastery_records.append({
            "student_id": sid,
            "class_id": cid,
            "skill": skill,
            "unit_key": unit_key,
            "ema_score": ema,
            "last_score": last_score,
            "test_count": test_cnt,
            "mastery_status": status,
            "last_tested": last_date
        })

    if batch_params:
        if class_id:
            cursor.execute("DELETE FROM skill_mastery WHERE class_id = ?", (class_id,))
        elif student_id:
            cursor.execute("DELETE FROM skill_mastery WHERE student_id = ?", (student_id,))
        else:
            cursor.execute("DELETE FROM skill_mastery")

        cursor.executemany("""
            INSERT INTO skill_mastery (
                student_id, class_id, skill, unit_key, ema_score, last_score, test_count, mastery_status, last_tested, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(student_id, class_id, skill, unit_key) DO UPDATE SET
                ema_score = excluded.ema_score,
                last_score = excluded.last_score,
                test_count = excluded.test_count,
                mastery_status = excluded.mastery_status,
                last_tested = excluded.last_tested,
                updated_at = excluded.updated_at
        """, batch_params)
        conn.commit()

    return mastery_records
