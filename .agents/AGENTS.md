# Agentic RAG / Text-to-SQL Triage Rule

When building or modifying Text-to-SQL RAG bots:
- **Triage Step**: Never pass a user's raw query directly to the SQL generation prompt if it contains domain-specific ambiguities.
- **Intent Classification**: Use a fast LLM step to classify the user's prompt as either `READY_TO_SQL` or `NEEDS_CLARIFICATION`.
- **Clarification Loop**: If `NEEDS_CLARIFICATION`, generate a clarifying question (e.g., "Do you mean 8-hour blocks for 'shift'?"). Do not guess definitions for business metrics (like 'production' = row count). Wait for user input to resolve ambiguity before proceeding to SQL generation.
- **Hybrid Triage Architecture**: Triage must combine fast deterministic pre-filtering (0-match / generic-only word checks) with an LLM JSON slot extractor for ambiguous queries.
- **JSON Parse & Fallback Guard**: When parsing LLM triage JSON responses, ALWAYS wrap decoding in a strict `try/except` block (`json.JSONDecodeError`, `KeyError`). If the LLM returns broken or unparseable JSON, gracefully fall back to `READY_TO_SQL` rather than throwing an error or halting pipeline execution.
- **Query Resolution (Dialogue Shielding)**: Small LLMs fail at SQL generation when fed raw multi-turn dialogue histories. If a user is answering a clarifying question, you MUST use a fast LLM step to rewrite the history into a single, fully-resolved standalone query (e.g., rewrites "User: EGA by shift -> Bot: What shifts? -> User: Morning" into "Calculate EGA for the morning shift"). 
- Pass ONLY this resolved, standalone query to the SQL generator. Never pass raw chat transcripts directly into the SQL generation prompt.
- **Whitelist Domain Terms**: Triage agents operate without the full database schema or RAG glossary context. Always explicitly whitelist standard industrial terms and acronyms (e.g., EGA, OEE, BPM, GSM, machine, loop, line) in the triage prompt to prevent false-positive clarification loops.
- **Template-First Routing**: When the system has deterministic SQL templates (e.g., `formulas.json`), the template path MUST be the primary route. The LLM-only path should be a last resort, not the default. Never let broad pattern-matching (e.g., checking for words like "per", "each", "by") bypass a verified template. Instead, build the template SQL first, then let the LLM modify it only when genuinely needed (e.g., adding GROUP BY dimensions).

### AST-Based SQL Rewriting Invariant (`sqlglot`)
- **Strict Prohibition:** NEVER use string replacement, slicing, or regex (`re.sub`, `re.search`) to transform, inject filters into, or repair SQL queries.
- **AST Parser Standard:** Always parse SQL queries into an AST using `sqlglot` (`sqlglot.parse_one(sql, read="postgres")`).
- **AST Mutations:**
  - Column / Table Swapping: Traverse `exp.Column` / `exp.Table` nodes.
  - Filter Injection: Append `exp.Where` nodes to `exp.Select`.
  - GROUP BY / Aggregations: Check `node.find_ancestor(exp.AggFunc)` before wrapping columns in `exp.Sum`.
- **Schema Validation Guard:** Before executing any SQL, cross-reference AST column/table references against the connected database schema dictionary. Drop or replace hallucinated columns before database execution.
- **Table Alias Map Resolution:** When inspecting or mutating AST `exp.Column` nodes, always resolve table alias nodes (`exp.Table.alias` -> `exp.Table.name`, e.g., `w` -> `wastage_records`) against the connected database `schema_info` before checking column validity.
- **Numeric Aggregate Type Safety Guard:** Never replace an invalid column node located inside `exp.Sum`, `exp.Avg`, or `exp.AggFunc` with a non-numeric (`TEXT`, `VARCHAR`, `CHAR`, `TIMESTAMP`) column. Inspect column data types dynamically from `schema_info` and restrict aggregate replacements to numeric types (`INTEGER`, `REAL`, `FLOAT`, `DOUBLE`, `NUMERIC`).
- **SELECT Alias Preservation:** Preserve SELECT alias names (`exp.Alias`) referenced in `exp.OrderBy` or `exp.GroupBy` clauses so they are recognized as valid alias identifiers rather than hallucinated database columns.

### Database-Agnostic Schema Invariant
- **No Hardcoded Schema Constants:** NEVER hardcode table names, column names, or table-specific column mappings in python logic or AST rewriters.
- **Dynamic Schema Inspection:** Always inspect the active connected database schema dictionary (`schema_info`) at runtime to determine:
  - Which table owns a given column (`schema_info["tables"][i]["columns"]`).
  - Which time/date column exists on a table (`timestamp`, `start_time`, `created_at`, `production_start_time`).
  - Whether a table contains a pre-computed `shift` column vs requiring SQL timestamp extraction.
- **Universal Fuzzy Metric Matching:** Use fuzzy string matching (Levenshtein distance / embedding similarity) to resolve user typos (`astage` → `wastage`) against active schema metrics, rather than hardcoding exact substring overrides.

### Pure Schema-Driven AST Invariant
- **Zero Schema Assumption:** Never assume column names (e.g. `start_time`, `machine_id`) or table names in AST transformations or python logic.
- **Dynamic Entity Removal:** When a user query focuses on a specific dimension (e.g. `shift`), dynamically inspect `schema_info` to prune other entity identifier columns (`machine_id`, `equipment_id`, `sensor_id`, `line_id`) without hardcoding column names.
- **Dynamic Time Field Resolution:** Always query `schema_info` for the table's active timestamp/date column (`TIMESTAMP`, `DATE`, `TIMESTAMPTZ`, or name containing `time`/`date`) before constructing time-based SQL expressions.

### Multi-Turn Dialogue & Topic-Shift Shielding
- **Topic-Shift Detection:** Multi-turn dialogue resolvers MUST NOT use hardcoded keyword lists (e.g., `NEW_TOPIC_KEYWORDS`) to detect topic shifts. Hardcoded keyword gates create false positives (dropping valid follow-up context) and false negatives (bleeding old filters into new topics). Instead, always pass the query through the LLM resolver with explicit prompt instructions to distinguish follow-ups from fresh topics semantically.

### Decimal JSON Serialization Guard
- When building database agentic loops, always sanitize query results before JSON serialization or LLM prompting. Convert any `decimal.Decimal` types (common in PostgreSQL `NUMERIC` data type reflection) recursively into python `float` or `int`.

### SQLAlchemy Connection Autobegin Transaction Guard
- Modern SQLAlchemy (v2.0+) autobegins transactions on connection-level statement executions. To configure statement timeouts (e.g., `SET LOCAL statement_timeout`) and execute queries safely without raising transaction state conflicts, always wrap the operations inside a single unified `with conn.begin() as trans:` context block.

### NumPy Array Shape Safety Guard
- Never evaluate the truth value of raw numpy arrays (e.g., `if norm == 0`). Always flatten multidimensional array inputs to 1D via `np.ravel()` or `.flatten()` prior to evaluating array conditions, calculating norms, or executing cosine rescoring metrics.

### Dialogue Resolver Simplification Guard
- Dialogue resolvers must simplify follow-up questions to direct schema-matching nouns. Prevent the resolver from generating verbose phrasing (e.g., "What are the details of...") that leads query planners to join unrelated tables.
