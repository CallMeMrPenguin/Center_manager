import os
import re
import json

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
def _resolve_unit_config() -> str:
    new_p = os.path.join(BASE_DIR, "configs", "unit_config.json")
    if os.path.exists(new_p):
        return new_p
    old_p = os.path.join(BASE_DIR, "unit_config.json")
    if os.path.exists(old_p):
        return old_p
    os.makedirs(os.path.join(BASE_DIR, "configs"), exist_ok=True)
    return new_p

UNIT_CONFIG_FILE = _resolve_unit_config()

# Official Tiếng Anh Global Success Curriculum (Grades 6 - 12)
DEFAULT_UNIT_DATA = {
    "6": {
        "1": {"name": "My New School", "grammar": "Present Simple & Adverbs of Frequency", "grammar_topics": ["Present Simple", "Adverbs of Frequency"]},
        "2": {"name": "My House", "grammar": "Possessive Case & Prepositions of Place", "grammar_topics": ["Possessive Case", "Prepositions of Place"]},
        "3": {"name": "My Friends", "grammar": "Present Continuous", "grammar_topics": ["Present Continuous"]},
        "4": {"name": "My Neighbourhood", "grammar": "Comparative Adjectives", "grammar_topics": ["Comparative Adjectives"]},
        "5": {"name": "Natural Wonders of Viet Nam", "grammar": "Countable and Uncountable Nouns & Modal Verbs (Must / Mustn't)", "grammar_topics": ["Countable and Uncountable Nouns", "Modal Verbs (Must / Mustn't)"]},
        "6": {"name": "Our Tet Holiday", "grammar": "Modal Verbs (Should / Shouldn't) & Some / Any for Amount", "grammar_topics": ["Modal Verbs (Should / Shouldn't)", "Some / Any for Amount"]},
        "7": {"name": "Television", "grammar": "Wh-questions & Conjunctions in Compound Sentences (And, But, So)", "grammar_topics": ["Wh-questions", "Conjunctions in Compound Sentences (And, But, So)"]},
        "8": {"name": "Sports and Games", "grammar": "Past Simple & Imperatives", "grammar_topics": ["Past Simple", "Imperatives"]},
        "9": {"name": "Cities of the World", "grammar": "Possessive Adjectives & Possessive Pronouns", "grammar_topics": ["Possessive Adjectives", "Possessive Pronouns"]},
        "10": {"name": "Our Houses in the Future", "grammar": "Future Simple (Will) & Might for Future Possibility", "grammar_topics": ["Future Simple (Will)", "Might for Future Possibility"]},
        "11": {"name": "Our Greener World", "grammar": "Articles (A, An, The) & First Conditional", "grammar_topics": ["Articles (A, An, The)", "First Conditional"]},
        "12": {"name": "Robots", "grammar": "Superlative Adjectives (Short Adjectives)", "grammar_topics": ["Superlative Adjectives (Short Adjectives)"]}
    },
    "7": {
        "1": {"name": "Hobbies", "grammar": "Present Simple & Verbs of Liking and Disliking", "grammar_topics": ["Present Simple", "Verbs of Liking and Disliking"]},
        "2": {"name": "Healthy Living", "grammar": "Simple Sentences", "grammar_topics": ["Simple Sentences"]},
        "3": {"name": "Community Service", "grammar": "Past Simple", "grammar_topics": ["Past Simple"]},
        "4": {"name": "Music and Arts", "grammar": "Comparisons (Like, Different from, (Not) as... as)", "grammar_topics": ["Comparisons (Like, Different from, (Not) as... as)"]},
        "5": {"name": "Food and Drink", "grammar": "Quantifiers (Some, Any, A lot of, Lots of) & How much / How many", "grammar_topics": ["Quantifiers (Some, Any, A lot of, Lots of)", "How much / How many"]},
        "6": {"name": "A Visit to a School", "grammar": "Prepositions of Time and Place (At, In, On)", "grammar_topics": ["Prepositions of Time and Place (At, In, On)"]},
        "7": {"name": "Traffic", "grammar": "It indicating distance & Modal Verbs (Should / Shouldn't)", "grammar_topics": ["It indicating distance", "Modal Verbs (Should / Shouldn't)"]},
        "8": {"name": "Films", "grammar": "Connectors (Although / Though & However)", "grammar_topics": ["Connectors (Although / Though & However)"]},
        "9": {"name": "Festivals around the World", "grammar": "Yes/No Questions", "grammar_topics": ["Yes/No Questions"]},
        "10": {"name": "Energy Sources", "grammar": "Present Continuous", "grammar_topics": ["Present Continuous"]},
        "11": {"name": "Travelling in the Future", "grammar": "Future Simple & Possessive Pronouns", "grammar_topics": ["Future Simple", "Possessive Pronouns"]},
        "12": {"name": "English-speaking Countries", "grammar": "Articles (A, An, The)", "grammar_topics": ["Articles (A, An, The)"]}
    },
    "8": {
        "1": {"name": "Leisure Time", "grammar": "Verbs of Liking and Disliking + Gerunds / To-infinitives", "grammar_topics": ["Verbs of Liking and Disliking + Gerunds", "Verbs of Liking and Disliking + To-infinitives"]},
        "2": {"name": "Life in the Countryside", "grammar": "Comparative Forms of Adverbs", "grammar_topics": ["Comparative Forms of Adverbs"]},
        "3": {"name": "Teenagers", "grammar": "Simple Sentences & Compound Sentences", "grammar_topics": ["Simple Sentences", "Compound Sentences"]},
        "4": {"name": "Ethnic Groups of Viet Nam", "grammar": "Yes/No and Wh-questions & Countable and Uncountable Nouns", "grammar_topics": ["Yes/No and Wh-questions", "Countable and Uncountable Nouns"]},
        "5": {"name": "Our Customs and Traditions", "grammar": "Zero Article & Articles (A, An, The)", "grammar_topics": ["Zero Article", "Articles (A, An, The)"]},
        "6": {"name": "Lifestyles", "grammar": "Future Simple & First Conditional", "grammar_topics": ["Future Simple", "First Conditional"]},
        "7": {"name": "Environmental Protection", "grammar": "Complex Sentences with Adverb Clauses of Time", "grammar_topics": ["Complex Sentences with Adverb Clauses of Time"]},
        "8": {"name": "Shopping", "grammar": "Adverbs of Frequency & Present Simple for Future Events", "grammar_topics": ["Adverbs of Frequency", "Present Simple for Future Events"]},
        "9": {"name": "Natural Disasters", "grammar": "Past Continuous", "grammar_topics": ["Past Continuous"]},
        "10": {"name": "Communication in the Future", "grammar": "Prepositions of Place and Time & Possessive Pronouns", "grammar_topics": ["Prepositions of Place and Time", "Possessive Pronouns"]},
        "11": {"name": "Science and Technology", "grammar": "Reported Speech (Statements)", "grammar_topics": ["Reported Speech (Statements)"]},
        "12": {"name": "Life on Other Planets", "grammar": "Reported Speech (Questions)", "grammar_topics": ["Reported Speech (Questions)"]}
    },
    "9": {
        "1": {"name": "Local Community", "grammar": "Question Words before To-infinitives & Phrasal Verbs", "grammar_topics": ["Question Words before To-infinitives", "Phrasal Verbs"]},
        "2": {"name": "City Life", "grammar": "Double Comparatives & Phrasal Verbs", "grammar_topics": ["Double Comparatives", "Phrasal Verbs"]},
        "3": {"name": "Healthy Living for Teens", "grammar": "Modal Verbs in First Conditional Sentences", "grammar_topics": ["Modal Verbs in First Conditional Sentences"]},
        "4": {"name": "Remembering the Past", "grammar": "Past Continuous & Wish + Past Simple", "grammar_topics": ["Past Continuous", "Wish + Past Simple"]},
        "5": {"name": "Our Experiences", "grammar": "Present Perfect", "grammar_topics": ["Present Perfect"]},
        "6": {"name": "Vietnamese Lifestyle: Then and Now", "grammar": "Verbs + To-infinitive & Verbs + V-ing", "grammar_topics": ["Verbs + To-infinitive", "Verbs + V-ing"]},
        "7": {"name": "Natural Wonders of the World", "grammar": "Reported Speech (Yes/No Questions)", "grammar_topics": ["Reported Speech (Yes/No Questions)"]},
        "8": {"name": "Tourism", "grammar": "Relative Pronouns (Who, Which, Whose)", "grammar_topics": ["Relative Pronouns (Who, Which, Whose)"]},
        "9": {"name": "World Englishes", "grammar": "Defining Relative Clauses", "grammar_topics": ["Defining Relative Clauses"]},
        "10": {"name": "Planet Earth", "grammar": "Non-defining Relative Clauses", "grammar_topics": ["Non-defining Relative Clauses"]},
        "11": {"name": "Electronic Devices", "grammar": "Suggest / Advise / Recommend + V-ing / Clause with Should", "grammar_topics": ["Suggest / Advise / Recommend + V-ing", "Suggest / Advise / Recommend + (that) S + (should) + V"]},
        "12": {"name": "Career Choices", "grammar": "Adverbial Clauses of Concession, Result, and Reason", "grammar_topics": ["Adverbial Clauses of Concession", "Adverbial Clauses of Result", "Adverbial Clauses of Reason"]}
    },
    "10": {
        "1": {"name": "Family Life", "grammar": "Present Simple vs Present Continuous", "grammar_topics": ["Present Simple vs Present Continuous"]},
        "2": {"name": "Humans and the Environment", "grammar": "Future with Will and Be going to & Passive Voice", "grammar_topics": ["Future with Will and Be going to", "Passive Voice"]},
        "3": {"name": "Music", "grammar": "Compound Sentences & To-infinitives and Bare Infinitives", "grammar_topics": ["Compound Sentences", "To-infinitives and Bare Infinitives"]},
        "4": {"name": "For a Better Community", "grammar": "Past Simple vs Past Continuous with When and While", "grammar_topics": ["Past Simple vs Past Continuous with When and While"]},
        "5": {"name": "Inventions", "grammar": "Present Perfect & Gerunds and To-infinitives", "grammar_topics": ["Present Perfect", "Gerunds and To-infinitives"]},
        "6": {"name": "Gender Equality", "grammar": "Passive Voice with Modals", "grammar_topics": ["Passive Voice with Modals"]},
        "7": {"name": "Viet Nam and International Organisations", "grammar": "Comparative and Superlative Adjectives", "grammar_topics": ["Comparative and Superlative Adjectives"]},
        "8": {"name": "New Ways to Learn", "grammar": "Relative Clauses (Defining and Non-defining)", "grammar_topics": ["Defining Relative Clauses", "Non-defining Relative Clauses"]},
        "9": {"name": "Protecting the Environment", "grammar": "Reported Speech", "grammar_topics": ["Reported Speech"]},
        "10": {"name": "Ecotourism", "grammar": "Conditional Sentences Type 1 and Type 2", "grammar_topics": ["Conditional Sentences Type 1 and Type 2"]}
    },
    "11": {
        "1": {"name": "A Long and Healthy Life", "grammar": "Past Simple vs Present Perfect", "grammar_topics": ["Past Simple vs Present Perfect"]},
        "2": {"name": "The Generation Gap", "grammar": "Modal Verbs (Must, Have to, Should)", "grammar_topics": ["Modal Verbs (Must, Have to, Should)"]},
        "3": {"name": "Cities of the Future", "grammar": "Stative Verbs in the Continuous Form & Linking Verbs", "grammar_topics": ["Stative Verbs in the Continuous Form", "Linking Verbs"]},
        "4": {"name": "ASEAN and Viet Nam", "grammar": "Gerunds as Subjects and Objects", "grammar_topics": ["Gerunds as Subjects and Objects"]},
        "5": {"name": "Global Warming", "grammar": "Present Participle Clauses & Past Participle Clauses", "grammar_topics": ["Present Participle Clauses", "Past Participle Clauses"]},
        "6": {"name": "Preserving Our Heritage", "grammar": "To-infinitive Clauses", "grammar_topics": ["To-infinitive Clauses"]},
        "7": {"name": "Education Options for School-leavers", "grammar": "Perfect Gerunds & Perfect Participle Clauses", "grammar_topics": ["Perfect Gerunds", "Perfect Participle Clauses"]},
        "8": {"name": "Becoming Independent", "grammar": "Cleft Sentences with It is/was... that/who...", "grammar_topics": ["Cleft Sentences with It is/was... that/who..."]},
        "9": {"name": "Social Issues", "grammar": "Linking Words and Phrases", "grammar_topics": ["Linking Words and Phrases"]},
        "10": {"name": "The Ecosystem", "grammar": "Compound Nouns", "grammar_topics": ["Compound Nouns"]}
    },
    "12": {
        "1": {"name": "Life Stories We Admire", "grammar": "Past Simple vs Past Continuous", "grammar_topics": ["Past Simple vs Past Continuous"]},
        "2": {"name": "A Multicultural World", "grammar": "Articles (Review and Extension)", "grammar_topics": ["Articles (Review and Extension)"]},
        "3": {"name": "Green Living", "grammar": "Verbs with Prepositions & Relative Clauses Referring to a Whole Sentence", "grammar_topics": ["Verbs with Prepositions", "Relative Clauses Referring to a Whole Sentence"]},
        "4": {"name": "Urbanisation", "grammar": "Present Perfect (Review and Extension) & Double Comparatives", "grammar_topics": ["Present Perfect (Review and Extension)", "Double Comparatives"]},
        "5": {"name": "The World of Work", "grammar": "Simple, Compound, and Complex Sentences", "grammar_topics": ["Simple, Compound, and Complex Sentences"]},
        "6": {"name": "Artificial Intelligence", "grammar": "Active and Passive Causatives", "grammar_topics": ["Active and Passive Causatives"]},
        "7": {"name": "The World of Mass Media", "grammar": "Adverbial Clauses of Manner and Result", "grammar_topics": ["Adverbial Clauses of Manner", "Adverbial Clauses of Result"]},
        "8": {"name": "Wildlife Conservation", "grammar": "Adverbial Clauses of Condition and Comparison", "grammar_topics": ["Adverbial Clauses of Condition", "Adverbial Clauses of Comparison"]},
        "9": {"name": "Career Paths", "grammar": "Three-word Phrasal Verbs", "grammar_topics": ["Three-word Phrasal Verbs"]},
        "10": {"name": "Lifelong Learning", "grammar": "Reported Speech: Reporting Orders, Requests, Offers, and Advice", "grammar_topics": ["Reported Speech: Reporting Orders, Requests, Offers, and Advice"]}
    }
}


def normalize_unit_entry(val):
    if isinstance(val, dict):
        name = str(val.get("name", "")).strip()
        grammar = str(val.get("grammar", "")).strip()
        raw_topics = val.get("grammar_topics")
        if isinstance(raw_topics, list) and len(raw_topics) > 0:
            grammar_topics = [str(t).strip() for t in raw_topics if str(t).strip()]
        elif isinstance(raw_topics, str) and raw_topics.strip():
            grammar_topics = [s.strip() for s in re.split(r'[\n\r&]+', raw_topics) if s.strip()]
        elif grammar:
            grammar_topics = [s.strip() for s in re.split(r'[\n\r&]+', grammar) if s.strip()]
        else:
            grammar_topics = []

        if not grammar and grammar_topics:
            grammar = " & ".join(grammar_topics)

        return {
            "name": name,
            "grammar": grammar,
            "grammar_topics": grammar_topics
        }

    val_str = str(val or "").strip()
    return {
        "name": val_str,
        "grammar": "",
        "grammar_topics": []
    }


def load_unit_config():
    """Loads unit configuration with both topic names and grammar topics."""
    if not os.path.exists(UNIT_CONFIG_FILE):
        try:
            with open(UNIT_CONFIG_FILE, "w", encoding="utf-8") as f:
                json.dump(DEFAULT_UNIT_DATA, f, indent=4, ensure_ascii=False)
            return DEFAULT_UNIT_DATA
        except Exception as e:
            print(f"Error initializing unit config: {e}")
            return DEFAULT_UNIT_DATA
    try:
        with open(UNIT_CONFIG_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)

        updated = False
        normalized_data = {}
        for grade, units in DEFAULT_UNIT_DATA.items():
            normalized_data[grade] = {}
            existing_units = data.get(grade, {})
            for unit_num, def_entry in units.items():
                if unit_num in existing_units:
                    norm = normalize_unit_entry(existing_units[unit_num])
                    if not norm["grammar"] and def_entry.get("grammar"):
                        norm["grammar"] = def_entry["grammar"]
                        norm["grammar_topics"] = def_entry.get("grammar_topics", [])
                        updated = True
                    normalized_data[grade][unit_num] = norm
                else:
                    normalized_data[grade][unit_num] = def_entry
                    updated = True

        for grade, units in data.items():
            if grade not in normalized_data:
                normalized_data[grade] = {}
                for u_num, u_val in units.items():
                    normalized_data[grade][u_num] = normalize_unit_entry(u_val)

        if updated:
            with open(UNIT_CONFIG_FILE, "w", encoding="utf-8") as f:
                json.dump(normalized_data, f, indent=4, ensure_ascii=False)
        return normalized_data
    except Exception as e:
        print(f"Error loading unit config: {e}")
        return DEFAULT_UNIT_DATA


def save_unit_config(config_data):
    """Saves unit configuration."""
    try:
        with open(UNIT_CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(config_data, f, indent=4, ensure_ascii=False)
        return True
    except Exception as e:
        print(f"Error saving unit config: {e}")
        return False
