# The Data Warehouse Toolkit (3rd Ed.), Interview-Ready Learning Guide

Ralph Kimball & Margy Ross. Wiley, 2013. 21 chapters. This guide is organized for **learning first, then drilling**. Every chapter section ends with "Interview angles" so you can see how the material gets asked.

> Note: This guide is written from knowledge of the book's content, not copied from the PDF. Chapter numbers and the technique names follow the 3rd edition's structure. Use it as a map, and read the book's Chapters 1-3, 6, 8, 19 in full if you have limited time (see the study plan at the end).

---

## 0. How to use this guide

| If you have | Do this |
|---|---|
| 1 evening | Read Part 1 (mental model), Part 3 (SCD types), Part 4 (fact table types), Part 12 (rapid-fire), Part 13 (exercise: design a retail star) |
| 1 week | Follow the 7-day plan in Part 15 |
| 2-3 weeks | Read the whole guide, then redo every design exercise on paper without looking |

The single most important interview skill: **talk through the four-step design process out loud** for any business scenario you're handed (pizza chain, ride-share, hospital, SaaS, bank). Almost every dimensional-modeling interview question reduces to that.

---

## Part 1. The mental model (Chapter 1)

### 1.1 Goals of a DW/BI system (Kimball's list)
1. Make information **easily accessible** (intuitive, business-labeled, fast).
2. Present information **consistently** (conformed labels/definitions, one version of truth).
3. **Adapt to change** (new questions, new data must not break existing apps or require reloading).
4. Present information in a **timely** way (latency matched to need).
5. **Protect** information assets (security, privacy).
6. Serve as the **authoritative and trustworthy foundation** for decision making.
7. Be **accepted by the business community**. If they don't use it, it failed.

### 1.2 The architecture (Kimball DW/BI architecture)
Four separate and distinct components:

1. **Operational source systems**: OLTP apps, ERP, CRM, files, APIs. Kimball treats them as outside the warehouse; you have little control over their format.
2. **ETL system** ("back room", the *kitchen*): extract, clean, conform, deliver. Not open to business users. Can use normalized (3NF) structures or flat files for staging *if useful*, but Kimball stresses it's **not** a query-able area.
3. **Presentation area** ("front room", the *dining room*): where data is organized, stored and made available for direct querying. **Must be dimensional**, must contain **atomic (detail) data** (not just summaries), and must adhere to the **enterprise bus architecture** (conformed dimensions & facts).
4. **Business intelligence applications**: ad hoc query tools, standard reports, dashboards, analytic apps, data mining/ML, operational BI.

The restaurant analogy (a favorite for interview "explain it simply" questions): ETL = kitchen (raw ingredients in, prepared dishes out, customers not allowed in); presentation area = dining room (what's served, presented consistently); BI apps = how guests eat.

### 1.3 Alternative architectures (know all four and their trade-offs)

| Architecture | Core idea | Kimball's view |
|---|---|---|
| **Independent data marts** | Each department builds its own stovepipe mart | Anti-pattern: inconsistent definitions, redundant ETL, can't drill across |
| **Inmon Corporate Information Factory (CIF), "hub-and-spoke"** | Normalized (3NF) enterprise data warehouse (EDW) first, then dependent dimensional/aggregated marts | Acceptable, but slow time-to-value; the normalized layer is hard for users; Kimball argues you'd still need the dimensional layer with atomic data |
| **Kimball DW/BI bus architecture** | Build business-process-focused dimensional models incrementally; integrate via **conformed dimensions** and the **bus matrix** | The recommended approach |
| **Hybrid (CIF + Kimball)** | Inmon-style normalized EDW feeding Kimball-style presentation | Pragmatic; Kimball says fine as long as presentation area is dimensional with atomic data |

Typical interview probe: **"Kimball vs Inmon?"** Answer: *Bottom-up/incremental by business process using conformed dimensions vs top-down enterprise normalized model first. Kimball optimizes for query performance, user understandability, and fast delivery of value; Inmon optimizes for enterprise-wide integration and normalization in a central repository. In practice, many shops do a hybrid, and both agree on integrated data and on delivering dimensional models to business users.* Avoid saying one is "wrong".

### 1.4 What dimensional modeling is
- A **presentation** technique (logical design) that is simultaneously **understandable** for business users and **fast** for queries.
- Same data as an ER model, but organized into **fact tables** (measurements) and **dimension tables** (context).
- A **star schema** (relational implementation) because the diagram looks like a star: central fact table, dimension tables radiating out. The same model in a multidimensional (OLAP) database is a **cube**.

### 1.5 Fact tables
- Store **performance measurements** from a business process event (a sale, a shipment, a claim payment).
- **Grain** = what one row represents. Declare it first.
- Columns: **foreign keys** to dimensions, **numeric facts**, sometimes **degenerate dimensions** (e.g., order number).
- **Primary key** = usually a composite of a subset of the foreign keys (the "natural" uniqueness set); sometimes a surrogate key is added for ETL convenience.
- Typically **deep, narrow** (many rows, few columns); the biggest tables in the warehouse (often 90%+ of storage).
- Facts should be numeric and **additive** where possible.

**Additivity classes**
| Type | Meaning | Example | Handling |
|---|---|---|---|
| Additive | Sum across all dimensions | Sales dollars | Safe to SUM |
| Semi-additive | Sum across some dimensions, not time | Account balance, inventory on hand | SUM across account/product; **AVG** (or last/period-end) across time |
| Non-additive | Cannot be summed at all | Ratios, unit price, percentages | Store the numerator & denominator as additive facts; compute ratio in BI layer |

Rules of thumb: store **additive components** (e.g., gross profit $ and revenue $) rather than the ratio (gross margin %). Null facts are fine (aggregate functions ignore nulls); **null foreign keys are not**, so use a default "Not Applicable/Unknown" dimension row instead.

### 1.6 Dimension tables
- Provide the **who, what, where, when, why, how** context for facts.
- **Wide, flat, denormalized**: dozens to 100+ attributes, descriptive text.
- **Surrogate key** (meaningless integer) as primary key (except date dimension commonly).
- Attributes become the **filters (WHERE), group-bys (GROUP BY), and report labels** (SELECT).
- "The quality of the dimension attributes determines the quality of the DW/BI system" ("data warehouse is only as good as its dimension attributes").
- Dimensions hold **hierarchies** as columns (product → brand → category → department) denormalized in one table.
- Typically **shallow** (thousands to a few million rows); customer dimensions can be larger.

### 1.7 Star schema vs OLAP cube vs snowflake
- **Star**: dimensions denormalized, one join level from fact.
- **Snowflake**: normalizing dimension hierarchies into sub-tables. Kimball generally **discourages** it: more joins, harder for users, and storage savings are trivial relative to fact tables. Exceptions: **outriggers** in limited, justified cases.
- **OLAP cubes (MOLAP)**: proprietary multidimensional structures; excellent query performance, rich analytic functions, but loading/size constraints. **ROLAP** = OLAP over relational stars. In Kimball's practice, the **relational star is the foundation** and cubes sit on top.

### 1.8 Drilling across and conformed dimensions (preview)
- **Drilling across**: combining results from two or more fact tables by issuing **separate queries per fact table**, grouped on **conformed dimension attributes**, then **merging on the row headers** (sort-merge / full outer join).
- Why not join facts to facts directly? Different grains → **fan-out / double counting** (the "chasm trap").

### 1.9 Myths about dimensional modeling (the book refutes these; likely interview material)
1. "Dimensional models are for **summary** data only." → No: atomic detail is the foundation; summaries are derived.
2. "Dimensional models are **departmental**, not enterprise." → They are organized around **business processes**, not departments; enterprise integration via conformed dimensions.
3. "Dimensional models are **not scalable**." → Fact tables with billions of rows are routine.
4. "Dimensional models are **only for predictable usage**." → Attributes are the ad hoc entry points; added grain-consistent attributes don't break anything.
5. "Dimensional models **can't be integrated**." → That's what the bus architecture does.

### 1.10 Common mistakes ("fatal flaws") (also in Ch. 2/10/17-18)
- Not declaring the grain; mixing grains in one fact table.
- Building from reports rather than from business processes and atomic data.
- Dimensions that are too narrow or only hold codes (no descriptions).
- Snowflaking everything.
- Too few or too many dimensions (typical star: 5-15 dimensions; Kimball suggests re-examining if you exceed ~25; use junk dimensions / combine correlated dimensions).
- Failing to conform dimensions → stovepipes.
- Forgetting a rich **date dimension**.
- No surrogate keys; overwriting history with no policy.

### Interview angles for Ch. 1
- "Explain a star schema to a non-technical person."
- "Why denormalize dimensions?" → Understandability + fewer joins + query performance, and dimensions are small and slowly changing so update anomalies matter little.
- "What goes in a fact table? What's grain?"
- "Semi-additive facts: give an example and how you'd aggregate."
- "Why surrogate keys?" (see Part 2).
- "Kimball vs Inmon", "data mart vs data warehouse", "star vs snowflake".

---

## Part 2. The Kimball Techniques catalog (Chapter 2): the book's spine

Chapter 2 is a ~50-page checklist of every technique, grouped as below. **Memorize the groupings and the one-line definition of each**. This is the single highest-ROI chapter for interviews.

### 2.1 Fundamental concepts
- **Gather business requirements and data realities**: two inputs: what business wants (interviews, analytic needs) and what source data can support (data profiling). Design needs *both*.
- **Collaborative workshops**: business reps + data modelers + ETL + BI together; the modeler facilitates but the business owns the content.
- **Four-step dimensional design process**:
  1. **Select the business process**
  2. **Declare the grain**
  3. **Identify the dimensions**
  4. **Identify the facts**
- **Business processes**: operational activities (taking an order, billing, claims processing) that generate or capture measurements; usually named as verbs ("Orders", "Shipments"). Not departments, not reports.
- **Grain**: the exact meaning of one fact-table row. Declare at the **most atomic** level you can get. Prefer atomic (it can be rolled up to anything; summaries can't be drilled to detail).
- **Dimensions for descriptive context**; **facts for measurements**.
- **Star schemas and OLAP cubes**.
- **Graceful extensions**: you can add facts (same grain), dimensions (single-valued at grain), dimension attributes, and even finer grain *without* breaking existing queries/apps if designed properly.

### 2.2 Basic fact table techniques
- **Fact table structure**: FKs + measurements; grain-defined; composite PK.
- **Additive, semi-additive, non-additive facts** (above).
- **Nulls in fact tables**: nulls OK for measures; never null FKs.
- **Conformed facts**: same measure used across fact tables must have identical business definition and units; otherwise rename them differently or convert units.
- **Transaction fact tables**: one row per event at a point in time (the most basic, atomic grain, dense in terms of event-driven rows; allows unlimited dimensionality).
- **Periodic snapshot fact tables**: one row per entity per period (daily balance, monthly inventory); **dense/predictable**: rows exist whether or not activity happened; good for status/balance/level measures.
- **Accumulating snapshot fact tables**: one row per **pipeline instance/lifecycle** (order → ship → invoice → payment); multiple **date FKs (role-playing)** for milestones; rows are **updated** as milestones are reached; include **lag/duration facts**.
- **Factless fact tables**: record **events** with no numeric measures (student attendance, product promoted-in-store coverage). Two kinds: **event tracking** and **coverage** tables (what *could* have happened, e.g., products on promotion in stores). Use a "count = 1" convenience fact optionally.
- **Aggregate fact tables or OLAP cubes**: precomputed rollups for performance; must be consistent with atomic data; use **shrunken** (conformed) dimensions; transparent via aggregate navigator.
- **Consolidated fact tables**: combine facts from multiple processes at the same grain (e.g., actual vs forecast) in one table when often analyzed together. (More ETL work; use when it makes analysis easier.)

### 2.3 Basic dimension table techniques
- **Dimension table structure**: surrogate key (PK), natural/durable key, many descriptive attributes.
- **Dimension surrogate keys**: simple integers assigned sequentially; benefits: **isolate DW from source key changes**, handle **SCD Type 2** versioning, handle **unknown/NA rows**, smaller fact table FKs, improved join speed, support **integration of multiple sources**, **late-arriving** placeholder rows.
- **Natural, durable, and supernatural keys**:
  - *Natural key*: from source system; can change, be reused, collide across systems.
  - *Durable key* ("supernatural key"): a **DW-assigned, persistent** key that never changes (even if natural key changes or sources are merged); used to track an entity across SCD2 versions (e.g., customer durable key stays the same across many surrogate-key versions).
- **Drilling down**: adding a row header/attribute from the dimension to a query (not a hierarchy requirement).
- **Degenerate dimensions**: dimension keys with **no dimension table** (order number, invoice number, ticket number) stored directly in the fact table. Used for grouping line items and as a transaction identifier.
- **Denormalized flattened dimensions**: collapse many-to-one hierarchies into a single table.
- **Multiple hierarchies in dimensions**: several hierarchies (e.g., product by brand and by category) co-exist in one dimension.
- **Flags and indicators as textual attributes**: replace cryptic Y/N/0/1 with business text ("Promotion Item", "Regular Item").
- **Null attributes in dimensions**: replace with descriptive text ("Unknown", "Not Applicable") so filters/group-bys work and reports aren't confusing.
- **Calendar date dimensions**: one row per day, with day/week/month/quarter/year, fiscal periods, holiday flags, weekday vs weekend, etc. Generated, **not** derived from facts; one of the few dimensions where a **smart key (YYYYMMDD int)** is acceptable (Kimball still often recommends a real surrogate with the natural date in the table; the smart key is accepted for the date dimension specifically, plus a special row for "date not yet known/ N/A" which must use a reserved value, e.g., key -1 or 99991231).
- **Role-playing dimensions**: same physical dimension used multiple times in one fact table with different semantics (Order Date, Ship Date, Delivery Date → same Date dimension). Implement with **views** (or aliases) with column names renamed per role.
- **Junk dimensions**: combine low-cardinality **flags/indicators/miscellaneous attributes** into a single dimension (one row per distinct combination actually occurring, or the full Cartesian product if small) to avoid dozens of tiny dimensions or fact-table clutter.
- **Snowflaked dimensions**: normalized dimension; usually avoid.
- **Outrigger dimensions**: a dimension attached to another dimension (e.g., Customer → Date of first purchase → date dimension). Acceptable sparingly; avoid chains.

### 2.4 Integration via conformed dimensions
- **Conformed dimensions**: dimensions that have **the same meaning** (same attribute names, same values/keys, same definitions) across fact tables/marts. Either **identical** tables or one is a **strict subset (shrunken)** of the other. They enable **drilling across**.
- **Shrunken dimensions**: rollup of a base dimension (Month dimension from Date dimension; Brand from Product); a subset of attributes and rows; used for aggregates and for fact tables at higher grains (e.g., forecast by brand by month).
- **Drilling across**: described above.
- **Value chain**: natural flow of an organization's primary activities (supplier → manufacturing → distribution → retail → customer service); each step = business process = fact table(s) sharing conformed dimensions.
- **Enterprise data warehouse bus architecture**: incremental, process-by-process DW/BI construction with conformed dimensions as the **standard interfaces**, like a hardware bus where plug-in cards share a standard interface.
- **Enterprise data warehouse bus matrix**: rows = business processes, columns = dimensions; mark intersections. The planning, communication, and governance tool.
- **Detailed implementation bus matrix**: expands each row with grain, facts, and dimension attributes/roles.
- **Opportunity/stakeholder matrix**: rows = business processes (from bus matrix) × columns = business functions/departments; shows who cares about which process; used for prioritization.

### 2.5 Dealing with slowly changing dimension (SCD) attributes
(See Part 3 for deep dive.) Types **0, 1, 2, 3, 4, 5, 6, 7**.

### 2.6 Advanced dimension techniques
- **Dimension-to-dimension table joins** (outriggers; or ideally via a fact table).
- **Multivalued dimensions and bridge tables**: when a fact row relates to multiple dimension rows (patient with multiple diagnoses, account with multiple holders). Add a **bridge table** with a **group key** and (usually) a **weighting factor** summing to 1.0 to avoid double-counting (or to allow "impact" vs "weighted" reports).
- **Time-varying multivalued bridge tables**: bridge with effective/expiration dates to track membership changes over time.
- **Behavior tag time series**: store customer behavior tags (e.g., recency/frequency scores) as a time series of a **fact table** (periodic snapshot), and optionally attach the current tag to the dimension.
- **Behavior study groups**: capture a complex behavioral cohort (e.g., customers who bought X in period Y) in a **simple table of keys** (a "study group" dimension) that can be reused as a dimension filter. The group is frozen for study.
- **Aggregated facts as dimension attributes**: put facts (lifetime spend, balance) as attributes (banded) in dimensions to support filtering/grouping (e.g., "customers by lifetime spend band"). Derived by ETL; changes → Type 1 or 2 policy.
- **Dynamic value bands**: bands of values (e.g., account balance 0-100, 100-1000) defined at query time through a **band dimension/lookup table**, not hardcoded.
- **Text comments dimension**: free-text comments stored in a separate dimension (or a degenerate-like key) rather than cluttering fact table; keep out of main queries.
- **Multiple time zones**: carry **two date/time stamps**, UTC and local, as well as time-of-day dimension; sometimes two sets of keys in fact.
- **Measure type dimension**: when facts vary widely (hundreds of measures with sparse use), pivot into one-fact-per-row with a **fact name/type dimension** (trade-off: narrow rows but harder arithmetic across measures).
- **Step dimension**: for sequential processes (web page steps, order stages), a dimension for step sequence & total step count helps analyze position in a process.
- **Hot swappable dimensions**: a fact table that can be viewed through different versions of a dimension (e.g., different customer-profile dimension variants by user group), implemented with views.
- **Abstract generic dimensions**: avoid a single generic "Entity/Thing" dimension for everything; it destroys understandability.
- **Audit dimensions**: metadata describing **how and when the fact row was created** (ETL batch ID, data quality score, source system, whether values were estimated, etc.), attached to each fact row so users can filter by data quality.
- **Late-arriving dimensions**: fact arrives before the dimension row. Create a **placeholder/inferred member** (dimension row with natural key + defaults), then **update** when real data arrives (Type 1 overwrite for inferred row, or Type 2 if it changes properly afterwards).

### 2.7 Advanced fact table techniques
- **Fact table surrogate keys**: assign a sequential surrogate PK to each fact row to (a) support ETL **restart/recovery**, (b) make **updates/deletes** and **audit** easier, (c) enable replicated/mirrored facts, (d) provide a single column row identifier.
- **Centipede fact tables**: a fact table with many (dozens of) dimension FKs due to **over-normalized hierarchies** (each hierarchy level as its own dimension). Fix: flatten hierarchies into the dimension (a centipede is an anti-pattern: 100 legs).
- **Numeric values as attributes or facts**: decide by usage; if the value is mostly used to **constrain/group** (like list price band, standard cost), it's an attribute; if used in **calculations** (sum/avg), it's a fact; sometimes both.
- **Lag/duration facts**: store elapsed time between milestones (computed in ETL) especially in accumulating snapshots.
- **Header/line fact tables**: header-level and line-level in one structure; **allocate header facts (e.g., freight, header discount) down to line items** so everything is at line grain and additive. Avoid keeping header facts at line grain unallocated, which would overcount when summed.
- **Allocated facts**: spreading header-level or shared costs over lines by some rule (proportional to extended price, etc.).
- **Profit and loss fact tables using allocations**: allocate all costs down to the lowest grain (e.g., shipment-line level) to produce a true granular P&L (the "allocation ... is controversial but powerful").
- **Multiple currency facts**: store both **local currency** and **standard/reporting currency** facts plus a conversion-rate (or currency dimension) in the fact row; sometimes a separate currency-conversion fact table for daily rate × currency pair.
- **Multiple units of measure facts**: store quantity in all needed UoMs (e.g., cases, units, pounds), or store base + conversion factors in the dimension; avoid forcing business users to convert.
- **Year-to-date facts**: avoid storing YTD in fact tables (non-additive over time; harms atomic semantics). Compute YTD in BI layer. (In the GL chapter they note YTD facts are sometimes pragmatically included in snapshots; but caution.)
- **Multipass SQL to avoid fact-to-fact table joins**: query each fact table separately, then merge result sets (drill across).
- **Timespan tracking in fact tables**: for fact rows that are valid for a time range (e.g., employee salary, insurance coverage), add **effective date / expiration date / current-row indicator** to the fact table (a "timespan fact table").
- **Late arriving facts**: facts that arrive after their transaction date; must be assigned the **dimension rows that were effective at the time of the transaction** (look up SCD2 version by transaction date), and snapshots may need recalculation.

### 2.8 Advanced structural dimension techniques
- **Heterogeneous supertype and subtype products**: when business has products with very different attributes (e.g., checking account vs mortgage vs credit card), build a **supertype** dimension with common attributes + **subtype** dimensions/fact tables with specific attributes and facts (**custom** tables) and use the supertype for cross-product analysis.
- **Pathstring attributes (ragged/variable-depth hierarchies, option 2)**: store the full path to each node as a string (e.g., `\A\B\C\`) with LIKE-based rollups.
- **Ragged/variable depth hierarchies with bridge tables**: bridge table lists **every ancestor-descendant pair** (parent key, child key, number of levels, top flag, bottom flag) for flexible rollups; fact keys point to the dimension row of the node; join through bridge to roll up. Preferred in modern use for rich hierarchy analytics; SQL engines also support recursive CTEs, but Kimball emphasizes BI-tool friendliness.
- **Modular design with shared foundations** and **fixed-depth hierarchies** as flat dimension columns.

### 2.9 Special purpose schemas
- **Supertype/subtype schemas** (heterogeneous products).
- **Real-time fact tables**: hot partition/streaming loading; trade-offs between latency & integrity.
- **Error event schemas** (ETL error tracking: error event fact + audit dimension, see Ch. 19).

### Interview angles for Ch. 2
Be able to define **any** term above in 1-2 sentences and give an example. Commonly asked: degenerate dimension, junk dimension, role-playing dimension, conformed dimension, bridge table, factless fact table, accumulating snapshot, late-arriving facts/dimensions, mini-dimension, surrogate vs natural vs durable key, audit dimension, bus matrix.

---

## Part 3. Slowly Changing Dimensions: the most-asked topic

A **slowly changing dimension** attribute is one whose value changes occasionally over time (customer address, product category, employee department). Policy must be decided **per attribute**, not per dimension.

| Type | Name | Mechanics | History? | Use when | Pitfalls |
|---|---|---|---|---|---|
| **0** | Retain original | Never changes (e.g., original credit score, date of birth, original signup channel) | Original only | "Durable" attributes; also "as originally" | Must make sure ETL never updates |
| **1** | Overwrite | Update the attribute in place | None | Corrections; or business doesn't need history | Aggregates built on old value become stale; breaks reproducibility of past reports; need to refresh aggregates/cubes |
| **2** | Add new row | New row with **new surrogate key** each time attribute changes; add **effective date, expiration date, current-row indicator** (and optionally row-change reason) | Full, partitions history precisely | Default workhorse for tracking history | Dimension grows; need durable key to track entity across versions; must handle fact-to-dimension key assignment by effective date |
| **3** | Add new attribute | Add column "previous value" (or "alternate reality") | Limited (current + 1 prior) | Business wants both old & new views simultaneously (e.g., territory realignment), "soft" changes | Doesn't scale beyond few changes |
| **4** | Add mini-dimension | Break **rapidly changing** attributes (age band, income band, credit score band, etc.) into a small separate dimension; fact table has FK to both base dimension and mini-dimension | Via fact FK (the profile at transaction time) | Large dimension (millions of rows) with frequently changing attributes where Type 2 would explode row count | Need bands (not exact values) to keep the mini-dimension small; relationship exists only through fact table (no standalone link unless Type 5) |
| **5** | Mini-dimension + Type 1 outrigger | Type 4 plus a **Type 1 attribute** in the base dimension pointing to the **current** mini-dimension row (outrigger reference) | Current-profile via base dim, history via fact FK | Want current profile on the base dimension without a fact table | Type 1 overwrite impacts aggregates of base dim; "4+1 = 5" |
| **6** | Type 1 + 2 + 3 hybrid ("1+2+3 = 6") | Type 2 rows + a **current value attribute (Type 1)** overwritten on all historical rows for that natural key | Both as-was and as-is | Want to report history "as it was" and also "as it is today" in one dimension | More complex ETL; overwrite across versions |
| **7** | Dual Type 1 and Type 2 dimensions | Fact table has **both**: the **surrogate key** (Type 2, as-was) and the **durable key** (joins to a **current-only view** of the dimension, Type 1, as-is) | Both, via two joins | Same need as Type 6 but implemented via **two dimension views** | Two joins/dimension roles; but ETL simpler than 6 |

### SCD Type 2 details (always asked)
- Columns: `customer_key (SK)`, `customer_id (natural/durable)`, attributes, `row_effective_date`, `row_expiration_date` (use a far-future date such as 9999-12-31 instead of NULL so BETWEEN works), `current_row_indicator`.
- **Fact load**: look up the dimension SK **as of the fact's transaction date** (`txn_date BETWEEN effective AND expiration`), not just the current row, especially for late-arriving facts.
- **Not every attribute change needs a new row**: decide Type 1 vs Type 2 per attribute (e.g., overwrite typo corrections; version on territory change).
- **Hybrid within one row**: some attributes Type 1 (overwritten across all rows), some Type 2 (new row).

### SQL: SCD2 with MERGE (pattern)
```sql
-- 1. Close out changed current rows
MERGE INTO dim_customer d
USING stg_customer s
  ON d.customer_id = s.customer_id AND d.current_flag = 'Y'
WHEN MATCHED AND (d.city <> s.city OR d.segment <> s.segment) THEN
  UPDATE SET d.expiration_date = CURRENT_DATE - 1,
             d.current_flag    = 'N';

-- 2. Insert new versions and brand-new customers
INSERT INTO dim_customer (customer_id, name, city, segment,
                          effective_date, expiration_date, current_flag)
SELECT s.customer_id, s.name, s.city, s.segment,
       CURRENT_DATE, DATE '9999-12-31', 'Y'
FROM stg_customer s
LEFT JOIN dim_customer d
  ON d.customer_id = s.customer_id AND d.current_flag = 'Y'
WHERE d.customer_id IS NULL;      -- no current row (new or just closed)
```
(In dbt this is a **snapshot**; in Snowflake/BigQuery/Delta you'd use MERGE or streams/tasks.)

### SCD interview Q&A
- **"Customer moves from NY to CA. How does a sale last year report?"** Type 1: as CA (history rewritten). Type 2: as NY (history preserved). Type 6/7: either, your choice.
- **"What's a mini-dimension and when do you use it?"** Huge customer dimension with fast-changing demographic attributes; split into a small banded dimension, key stored in fact.
- **"Type 2 vs snapshot tables for tracking history?"** Type 2 tracks changes economically; periodic snapshots of the whole dimension (daily copy) waste space but are simple; mini-dimension handles rapid changes.
- **"How do you handle deletes in the source?"** Soft-delete flag/expire the current row; never delete dimension rows that facts reference.
- **"What about the fact table when SCD2 changes?"** Facts keep the old surrogate key; they are never updated just because a dimension changed (except Type 1 side effects through the attribute itself).

---

## Part 4. The three (plus) fact table types

| | Transaction | Periodic Snapshot | Accumulating Snapshot |
|---|---|---|---|
| **Grain** | One row per event/transaction | One row per entity per period | One row per pipeline/lifecycle instance |
| **Dates** | Single transaction date/time | Snapshot period end | Multiple milestone dates (role-playing) |
| **Density** | Sparse (rows only when events happen) | Dense (row regardless of activity) | Row inserted once, **updated** many times |
| **Growth** | Insert-only | Insert-only | Insert + update |
| **Facts** | Event amounts | Balances/levels/period totals | Milestone dates, lags, quantities/amounts |
| **Example** | POS line item | Daily inventory, monthly account balance | Order fulfillment, claims lifecycle, mortgage origination |
| **Question answered** | "What happened?" | "What's the status?" | "How long did each step take; where are we in the pipeline?" |

Additional types: **Factless** (event/coverage), **Aggregate**, **Consolidated**, **Timespan** (effective-dated facts), **Real-time**.

**Which to build?** Often **combine**: a transaction fact table at the atomic grain **plus** periodic snapshots (for status) and an accumulating snapshot (for pipelines). Transactions tell you what happened but are awkward for balances; snapshots tell you the state but lose individual events.

---

## Part 5. Chapter-by-chapter deep dive

### Chapter 3: Retail Sales (the canonical example; learn it cold)
**Business process**: retail POS sales. **Grain**: one row per **scanned product line item on a POS transaction**.
**Dimensions**: Date, Product, Store, Promotion, (Cashier, Method of Payment, Customer if loyalty-tracked). **Degenerate**: POS Transaction Number.
**Facts**: Sales quantity, regular unit price, discount unit price, net unit price (non-additive), extended discount amount, extended sales dollar amount, extended cost, extended gross profit (= sales − cost, additive; store *extended* values not unit prices so they're additive).
**Key teaching points**
- Why atomic grain: supports any query; handles "market basket analysis" (which products co-occur in a basket).
- **Calendar date dimension** attributes: day of week, month, quarter, fiscal period, holiday indicator, weekday indicator, selling season, major event; need not be derived; **generate years in advance**.
- **Product dimension**: SKU → brand → subcategory → category → department hierarchy flattened; package type, size, diet type; ~50+ attributes.
- **Store dimension**: store number, name, address, district, region, floor plan, size, open date, remodel date (roles of dates via outrigger or surrogate date keys); Type 2 for district realignment.
- **Promotion dimension (causal dimension)**: price reduction, ad type, display type, coupon type; one row per combination **promotion condition**; a "No Promotion" row; **lift analysis** requires factless coverage table to see items that were on promotion but **did not sell** (see Ch. 3 "Promotion coverage factless table").
- **Degenerate dimension (transaction number)** groups line items into a basket.
- **Nulls**: never null FKs; "No Promotion" is a real row.
- **Resisting normalization / snowflaking** the product hierarchy.
- **Factless coverage table**: `(date, product, store, promotion)` rows for what was on promotion; compare to sales to find non-sellers via `NOT EXISTS` / EXCEPT.
- **Facts to avoid**: store **unit price × quantity = extended** rather than unit price alone for additivity.
- **Size estimates**: stores × products-per-store-per-day × days to estimate fact table rows.
- Techniques here: surrogate keys, degenerate dim, date dim, junk dimension, role-playing, SCD handling, factless coverage.

*Interview angles*: "Design a star schema for retail sales." Walk the 4 steps: process = POS sales; grain = line item on a receipt; dims = date, product, store, promotion, cashier, payment, customer; facts = quantity, extended amounts. Then raise **conformed product/store/date dims** for other processes (inventory, procurement), the **degenerate transaction ID**, **promotion coverage**, **SCD2 on product/store**.

### Chapter 4: Inventory
**Models**: (1) **Inventory periodic snapshot** (quantity on hand, quantity sold, value at cost/latest selling price; grain: product × store × day); (2) **Inventory transactions** (receipt, inspection, bin placement, pick, return; **grain: one row per inventory transaction**, with a *transaction type dimension* or separate fact tables per transaction type); (3) **Inventory accumulating snapshot** (receiving-to-storage pipeline: dates for received, inspected, put away, with **lag facts** for duration).
**Key points**
- **Semi-additive**: quantity on hand is additive across products/stores, **not across time** (use AVG or period-end).
- **Derived metrics**: **inventory turns** = COGS / average inventory value; **days supply**; **gross margin return on inventory investment (GMROI)** = gross margin $ / average inventory at cost.
- **Snapshot density trap**: snapshot rows for products with zero on-hand create huge tables; strategies: store only non-zero rows (**sparse snapshot** with rules), or use **effective-dated** inventory rows (**timespan fact**) that only change when quantity changes (compressed snapshot).
- **Enhanced inventory facts**: number of days out of stock, units received, sold, ending on-hand.
- **Value chain**: manufacturer → warehouse → store; **conformed Product & Date** between inventory and sales enable inventory + sales drill-across (turns).
- **Fact table choices**: transaction table for detail + periodic snapshot for balances. The snapshot can be derived from transactions but is far more efficient to query.
- **Techniques**: semi-additive facts, periodic/accumulating snapshots, lag facts, **multiple units of measure**, handling "effective dates".

*Interview angles*: "How do you model inventory levels?" → periodic snapshot; "Why not sum across days?" → semi-additive; show query with `AVG(qty_on_hand)` per product over month, and **period-end** with a filter on last day of month.

```sql
-- Month-end on-hand by product, using a last-day-of-month flag in dim_date
SELECT p.category, SUM(f.qty_on_hand) AS month_end_on_hand
FROM fact_inventory_snapshot f
JOIN dim_date d    ON d.date_key = f.date_key
JOIN dim_product p ON p.product_key = f.product_key
WHERE d.month_key = 202403 AND d.last_day_of_month_flag = 'Y'
GROUP BY p.category;
```

### Chapter 5: Procurement
**Models**: **purchase order line transaction** fact; **blended vs separate** fact tables for requisition, PO, receipt, invoice, payment (separate if different grains/dimensionality; the **Procurement transactions** share a **transaction type dimension** if a single table is used, which is only OK with identical dimensionality); **accumulating snapshot** for PO lifecycle (request → approval → issue → receive → invoice → pay).
**Key points**
- **Procurement bus**: Buyer, Supplier/Vendor, Product, Contract Terms, Purchase Order Type, Date roles, Warehouse/Delivery location.
- **Complementary procurement snapshot**: a **periodic snapshot** of outstanding orders (open order backlog) built to complement transactions. Its mid-chapter caveat: don't pack too many dimensions into a single transaction fact table.
- **Contract management**: **factless fact** for contract coverage; **PO to contract** linking; compliance analysis (**spend under contract vs off-contract**).
- **Supplier performance**: on-time delivery, quality, lead-time **lag facts**.
- Pattern: **single vs multiple fact tables** driven by whether grains and dimensions are identical; avoid mixing grains.

*Interview angles*: "Model the purchasing process" → separate facts per milestone, accumulating snapshot for PO lifecycle, conformed supplier & product dims, role-playing dates, spend analytics.

### Chapter 6: Order Management
**Business processes**: order line transactions, **invoice** line transactions, **fulfillment pipeline** (accumulating snapshot), **returns/credits**; also customer **service-level** analysis.
**Key patterns**
- **Order line item** fact: grain = order line; dimensions: Order Date, Requested Ship Date (role-playing date dimension), Customer, Product, Sales Rep, Deal (promotion/terms), Order Type/Status (junk), Ship-to / Bill-to, **degenerate order number**.
- **Header/line** problem: header-level facts (freight, header discount, tax) → **allocate to line grain** (rules must be agreed with finance) so the model is additive and consistent. Alternatives (keeping header facts only on first line) are error-prone.
- **Role-playing dates**: order date, requested ship date, promised date, actual ship date, invoice date; same date dim via views; **time-of-day as a separate dimension (or two columns) if needed**; handle unknown dates via "Date not yet determined" row.
- **Junk dimension** for order flags & indicators (order type, payment type, rush indicator, etc.).
- **Multiple currencies**: store `amount_local`, `amount_usd` (or reporting currency) and exchange rate treatment (transactional vs period-end); ensures consistent analysis.
- **Invoice transactions**: grain = invoice line; includes **invoice line facts** for **P&L**: gross revenue, discounts, allowances, net revenue, costs → **waterfall** (a P&L "revenue to profit" waterfall using allocated facts).
- **Audit dimension**: attaches ETL metadata/data quality to each row.
- **Accumulating snapshot for order fulfillment**: milestone dates (order, approved, scheduled, picked, shipped, delivered, invoiced, paid), **lag measures** (order-to-ship, ship-to-deliver), **quantity facts**; row updated when each milestone occurs.
- **Customer dimension**: name, address, demographics, hierarchy (**customer → parent → ultimate parent** via ragged hierarchy bridge), **Type 2** for history; **mini-dimension** for rapid changes; **hierarchy** tools described again in CRM.
- **Order fulfillment "lag" measures** and **cumulative** measures.
- **Late arriving**: late facts, late dimensions covered through SCD2 lookup by date.
- **Consolidated facts**: orders vs shipments vs invoices vs backlog → shown on bus matrix; **conformed facts**: "net revenue" defined once.

*Interview angles*: This is a **top interview chapter**. Likely: "Orders table has header and lines. How do you model it?" → grain at line, header facts allocated, order number degenerate. "How do you track order → ship → deliver → invoice timing?" → accumulating snapshot with lag facts, updated in place; multiple date role-plays. "Currency conversion?" → dual currency facts.

### Chapter 7: Accounting
**Models**: **General ledger (GL) periodic snapshot** (grain: GL account × month; facts: ending balance, net change/period activity); **GL journal entries** (transaction fact; grain: journal entry line); **budget** facts (planned vs actual at coarser grain); **financial statement** dimensions.
**Key points**
- **Chart of accounts** dimension: account number, name, type (asset/liability/equity/revenue/expense), category, **statement hierarchy**.
- **Organization dimension** (cost centers, departments; possibly ragged hierarchy with a bridge).
- **Multiple fiscal calendars** (calendar vs fiscal; 4-4-5 / 4-5-4 periods) → date dimension attributes; **fiscal period dimension** with open/close status.
- **Year-to-date** facts: pragmatic exceptions in finance snapshots (YTD is natural for accountants), but prefer deriving.
- **Journal entry** transaction fact: debit/credit amounts, entry type, source (sub-ledger), approval; **drilling down to source transactions** (AP, AR, order mgmt), **bridging journal to sub-ledgers**.
- **Budgeting**: **budget at a different (higher) grain** than actual → separate fact table; compare via **drill-across with shrunken conformed dimensions** (e.g., budget by department by month vs actuals by cost center by day). Budget **versions/scenarios** (original, revised, forecast) use a **scenario/version dimension** (or keep separate fact tables).
- **Consolidation** across subsidiaries: **intercompany eliminations**, **multiple currencies**, **consolidated** fact table = **consolidated** view with **conformed account hierarchy**.
- **Variance**: actual − budget; store both and compute in BI, or put into consolidated fact table at identical grain.
- **Period close**: **adjustments** and late entries; **timespan** and **late-arriving facts** logic.
- **Dimension for facts, "Plus-minus" sign convention**: store debits/credits as signed amounts to be additive.
- **Hierarchies**: roll-up of accounts into statement lines via **bridge / pathstring**.

*Interview angles*: "How would you model financial reporting?" → GL snapshot + journal transactions; budget vs actual at conformed grain; fiscal calendar; account hierarchy; multi-currency; auditability back to source.

### Chapter 8: Customer Relationship Management (CRM)
**Core idea**: build an **analytic CRM** with a single, enriched **customer dimension** and customer-centric facts (the "360-degree view").
**Key techniques**
- **Customer dimension** design: **name & address parsing** (standardize, geocode, dedupe), **dates** (first purchase, etc.), **household & organization hierarchies** (customer → household; person → company), **demographics**, **behavior scores**, **aggregated facts as attributes** (lifetime value, total purchases banded), **status**, **flags as text**.
- **Single vs multiple customer dimensions**: aim for **one conformed customer dimension** across processes; **customer matching and deduplication** (survivorship rules; MDM) in ETL; **customer ID mapping** (cross-reference table).
- **Mini-dimensions** for demographics and rapidly changing behavior (Type 4), and **Type 2** for slow-changing.
- **Bridge tables for multivalued** attributes (a customer with multiple interests/ segments/ affiliations): weighting factors.
- **Behavior tag time series** (customer scores over time in a snapshot fact) and **behavior study groups** (frozen cohort of customer keys).
- **Dynamic value bands** (e.g., revenue bands defined in a lookup).
- **Step dimensions** for sequential customer activity (e.g., stages in a funnel); **customer lifecycle**: acquisition, activation, retention, churn.
- **Facts**: **customer interaction** (service calls, emails), **opportunity pipeline** (sales funnel accumulating snapshot), **campaign response** (campaign, response; factless for target/exposure), **customer satisfaction** surveys (measure type dimension).
- **Operational vs analytic CRM**: operational CRM = runs interactions; analytic CRM = analysis of customer behavior; need to feed insights back (closed-loop).
- **Customer as a "role"**: customers can be bill-to, ship-to, sold-to; use role-playing views for customer dimension; maintain **customer hierarchies** (parent/ultimate parent) possibly with ragged-hierarchy bridge.
- **Privacy / compliance** for customer data (GDPR-era best practice; the book's coverage is general).
- **Integrating external data** (demographics from vendors) and **outrigger/mini-dimension** usage.
- **Complex customer behavior**: use **study groups** to analyze "customers who...".

*Interview angles*: "How do you build a single view of the customer?" → conformed customer dimension with dedupe/survivorship, durable key, mini-dimensions, Type 2, hierarchy bridge. "How do you handle a customer with multiple addresses/phone numbers?" → separate dimension/outrigger or bridge; for analysis, choose primary vs bridge with weights.

### Chapter 9: Human Resources Management
**Models**: **Employee profile** (Type 2 dimension for job/department/manager changes), **Employee transaction** fact (hire, promotion, transfer, termination, salary change; grain: HR event) and **headcount periodic snapshot** (grain: employee × month).
**Key points**
- **Employee dimension**: Type 2 on department, job title, manager; **effective/expiration dates**; **management hierarchy** is **variable-depth/ragged** → **bridge table** (or pathstring); both **recursive** (employee → manager) and **bridge**.
- **Dimension with date attributes**: hire date, termination date (use date dimension role-plays or outriggers), **tenure** computed.
- **Multi-valued**: employees with multiple skills → **skills keyword bridge table** (with weighting); **time-varying** bridge for skill changes.
- **Survey/ assessment** facts (performance, satisfaction) via **measure type** dimension where varied.
- **Position vs employee**: separate **position** dimension (budgeted slot) when analyzing vacancies; **Type 2** on position.
- **Sensitivity**: salary data security; row-level security; **audit** trails.
- **Fact table timespan**: **timespan fact tables** for salary effective ranges (effective/expiry date) plus snapshots to answer "what was salary at time X".
- **Avoiding overly normalized HR** structures; **mini-dimension** for compensation bands.

*Interview angles*: "Model employee org chart and headcount over time." → Type 2 employee dimension + hierarchy bridge + monthly headcount snapshot + event transaction fact.

### Chapter 10: Financial Services (banking)
**Models**: **account periodic snapshot** (grain: account × month; facts: balance, interest, fees, transactions count), **account transaction** fact, **customer/household** dimensions.
**Key points**
- **Heterogeneous products** (checking, savings, mortgage, credit card): **supertype/subtype** pattern: supertype fact/dimension with common attributes and metrics; **subtype** (custom) with product-specific attributes/facts; **dimensional model split**: *core* (common) + *custom* (specific). Analysts use core for enterprise analysis, custom for line-of-business analysis.
- **Household dimension** and **account-customer bridge** (many-to-many: joint accounts) with **weighting factors** or "primary account holder" logic; **household** dimension tracks relationships.
- **Mini-dimension** for customer demographics, **Type 2** accounts.
- **Dimension triage**: too many dimensions → collapse into **junk** or **mini-dimensions**; manage **centipede** risk.
- **Supertype/subtype**, **multi-valued** (accounts with multiple customers), **hot-swap**, **dynamic value bands** (balance bands), **behavior scores**, **low-cardinality flags combined**.
- **Account status transitions**: Type 2 or timespan; **balance** semi-additive over time.
- **Triage of hundreds of facts**: **core vs custom**; **measure type dimension** for sparse facts.
- **Customer profitability** analysis with **allocated** costs (activity-based).
- **Regulatory/AML**: transaction history retention, audit.

*Interview angles*: "Bank has checking, mortgages, cards: one fact table or many?" → supertype for cross-selling & customer-level view plus separate custom stars by product line; conformed customer/household/date.

### Chapter 11: Telecommunications
**Content**: **Billing** (customer bills by service), **usage / call detail** (CDR) transactions, **service/ plan / device** dimension; **customer-account-service** relationships; **subscribers with multiple lines/devices**.
**Key points**
- **General ledger-like billing fact**: **bill line item** grain.
- **Usage fact**: call detail record grain: caller, called party, time, duration, tower, rating plan, product, cost; **huge volumes** (billions/day) → consider **aggregates**, partitioning, **time-of-day dimension**.
- **Geographic dimensions** (location, cell/tower), **multiple time zones**.
- **Subscription/plan** dimension: **Type 2** for plan changes, **promotions**.
- **Customer/account/location** hierarchy: multi-line accounts; bridge for many-to-many customers ↔ services.
- **Ragged, variable** relations between **customers and services**.
- **Network operations** analytics: outage events etc. (factless events).
- **Churn analysis**: **behavior tags**, **study groups**, **step dimension**.

### Chapter 12: Transportation
**Models**: **trip/itinerary** (multi-leg), airline **flight segment** grain; **shipments / logistics**.
**Key points**
- **Grain choice**: fact at **leg** (segment) grain with **degenerate trip / itinerary ID**; trip-level facts only via roll-up or **separate trip-level** table.
- **Multiple role-playing dimensions**: **origin and destination** (airport/city dimension twice), **departure/arrival date & time**; **time zones** (store UTC & local).
- **Combining correlated dimensions** (e.g., origin-destination pair as a single dimension, "route", to avoid a huge cross-product).
- **Class of service**, **fare** dimensions; **fare allocation across legs** (allocated facts).
- **Dimension for "equipment"** (aircraft, vehicle).
- **Fact tables for revenue, passengers, and operations** (on-time performance, delays; lag facts).
- **Pipeline** accumulating snapshots for shipments.
- **Time-of-day** and **date** as separate dimensions.
- **Multivalued** (crew on flights) via bridge.

### Chapter 13: Education
**Models**: **applicant pipeline** (accumulating snapshot: inquiry → application → admit → accept → enroll), **student registrations/enrollment** (transaction), **attendance** (factless event), **faculty/course** facts, **grades**.
**Key points**
- **Student dimension**: Type 2; **mini-dimension** for fast-changing; **multi-valued** majors/minors via bridge.
- **Course, Term, Instructor, Department, Section**.
- **Accumulating snapshot** with milestone dates and counts, **conversion lags**.
- **Factless** for **coverage** (course offering by instructor, student-section enrollment) and **event** (attendance).
- **Research grants** (financial), **facilities usage**.
- **Time-bound** data; **cohorts via study groups**.

### Chapter 14: Healthcare
**Models**: **billing/claims** facts (line item), **patient** and **provider** dimensions, **diagnosis** and **procedure** multi-valued, **clinical measurements** (EMR/EHR), **admission/discharge**.
**Key points**
- **Billing fact table**: grain = **claim line** (billing line item) with **degenerate claim/invoice number**; many **role-playing dates** (service, bill, payment); many dimensions (**patient, provider, facility, payer, procedure, diagnosis, diagnosis-related group (DRG)**).
- **Multiple diagnoses** per claim → **diagnosis group dimension** with a **bridge table**; **weighting factors** to prevent double counting, or pick "primary diagnosis" role-play.
- **Electronic medical records**: facts vary widely (labs, vitals) → **measure type dimension** / **fact name + value** (EAV-like) pattern, or **separate facts per observation type**; **text comments** dimension; **images/documents** referenced.
- **Dimension role: provider as attending, referring, billing** (role-playing).
- **Patient dimension**: **Type 2** and **mini-dimension** for fast-changing; **sensitive** data (HIPAA) → security & de-identification.
- **Multiple payers per patient** (primary/secondary insurance) via bridge.
- **Hot swappable dimensions** for different user views.
- **Measure type** for sparse numeric attributes.
- **Long-running episodes** (accumulating snapshot of episode of care).
- **Facts like charges vs payments vs adjustments**: separate or combined with **transaction type**.

### Chapter 15: Electronic Commerce (Web analytics / clickstream)
**Models**: **page event** (clickstream) fact, **session** fact, **ecommerce order** facts, **referral/campaign** tracking.
**Key points**
- **Clickstream grain**: **one row per page event (click)**; dimensions: Date & Time (separate), **Page**, **Event**, **Session**, **Referral**, **Product**, **Customer/Visitor**, **Step** (position in session), **Session type**; **degenerate session ID**.
- **Session fact (summary)** to complement atomic events: session duration, pages viewed, orders.
- **Identity resolution**: anonymous visitor → known customer via **cookies**, login events; **customer dimension linking**.
- **Referral & campaign** dimension (source/medium/ad).
- **Step dimension** (page sequence), **abandoned shopping cart** analysis, **click-to-conversion funnels**.
- **Bots/spiders** filtering at ETL.
- **Integrate web data with enterprise data**: via conformed customer, product, promotion, date.
- **Huge data volumes** → partitioning, aggregation, the sample/dev approaches.
- **Data quality**: time-zone & timestamps, session-ization rules in ETL.

### Chapter 16: Insurance
**Models**: **policy transactions** (new business, endorsements, renewals, cancellations), **premium periodic snapshot** (policy × coverage × month), **claim transactions** (reserve, payment, recovery), **claim accumulating snapshot** (lifecycle: reported → investigated → settled → closed).
**Key points**
- **Policy dimension (Type 2)**, **Coverage**, **Insured Item** (heterogeneous: auto, property, life → **supertype/subtype**), **Agent/Broker**, **Claimant**, **Cause of loss**.
- **Multi-valued**: policy ↔ multiple insured parties/drivers → **bridge**.
- **Timespan fact**: policy coverage effective/expiration (earned premium calc).
- **Earned vs written premium**: written at transaction, earned allocated over time → snapshot calculations.
- **Claim facts**: reserves (semi-additive balances), paid amounts, recoveries; **loss ratio** = losses / premium (ratio non-additive, compute from components).
- **Mini-dimension** for rating factors/ customer risk profile.
- **Factless** coverage (what's covered), **accident** involvement.
- **Conformed customer** with CRM; **reinsurance** analytics (advanced).
- **Late-arriving** transactions (retroactive endorsements) → **restating** snapshots.

(Domain chapters 10-16 all re-use the same toolkit; the **interview skill is recognizing which pattern applies**, not memorizing each industry's details.)

### Chapter 17: Kimball DW/BI Lifecycle Overview
The **Kimball Lifecycle** roadmap (the diagram is often asked):
1. **Program/Project Planning** (readiness assessment, scoping, justification), **Program/Project Management** runs throughout.
2. **Business Requirements Definition** (interviews & facilitated sessions; **requirements → bus matrix → prioritization**; "listen to the business" approach: understand their business processes and metrics, not report lists; includes **data realities** profiling in parallel).
3. Three parallel tracks:
   - **Technology track**: **technical architecture design → product selection & installation**.
   - **Data track**: **dimensional modeling → physical design → ETL design & development**.
   - **BI application track**: **BI application specification → BI application development**.
4. **Deployment** (integrating tracks, testing, training, documentation, support).
5. **Maintenance and growth** (support, education, prioritize next iteration).
- **Key principles**: focus on the business; build an **information infrastructure** (enterprise bus), deliver at the right grain with **incremental** deliveries (iterations of weeks–months), **deliver the complete solution** (data + BI apps + training + support).
- **Roles**: sponsor/executive, project manager, business analyst, data modeler, ETL architect/developer, BI developer, DBA, data steward, etc.
- **Requirements gathering**: top-down (business) + bottom-up (data realities); **interview** executives, middle management, IT, source system experts; capture **processes, metrics, dimensional attributes, data quality issues, success criteria**.
- **Readiness assessment factors**: strong sponsor, compelling business motivation, feasibility (data), cultural readiness, etc.
- **Agile alignment**: the book says Kimball approach is compatible with agile practices (iterative, user involvement).

*Interview angles*: "How would you kick off a new DW project?" → readiness, sponsor, interview business, prioritize processes via **opportunity/stakeholder matrix**, bus matrix, 3-track development, iterative delivery.

### Chapter 18: Dimensional Modeling Process and Tasks
**Modeling process overview**: 
1. **Preparation**: identify participants, review requirements, define naming conventions, set up documentation & tools, **gather data profiles**.
2. **High-level dimensional model** (the **bubble chart / graphical** with grain, dimensions, facts), drawn with the business in a **workshop**.
3. **Detailed model development**: columns, attributes, SCD policy, source mappings, **data lineage**, conformed attributes, **dimension & fact table design worksheets**, **business rules**.
4. **Review & validation**: with modelers, ETL team, BI developers, **business users** (walk through business questions to prove the model answers them), **DBAs/others**.
5. **Final design documentation**.
- **Output**: dimensional model diagrams, **spreadsheet/design documentation** (source-to-target mapping stubs), **enterprise bus matrix**.
- **Modeling style**: **iterative, collaborative**, not "modeler in a cave".
- **Issues**: naming conventions, **business-friendly names**; **dimension attribute** definitions (every attribute: description, sample values, SCD type, source).
- **Dimension and fact table design checks**: grain consistency, FK integrity, **conformed**, **additivity**.
- **Dimension granularity**; **drivers**: "**Model by business process**" and "**by data source**" alignment.
- **Reasons models fail**: skipping the business; wrong grain; modeling around reports; overcomplexity; no conformance.

### Chapter 19: ETL Subsystems and Techniques (the 34 subsystems)
**Requirements & realities (design drivers)**: business needs, compliance, data quality, security, data integration, data latency, archiving & lineage, BI delivery interfaces, available skills, legacy licenses.
**ETL architecture choices**: ETL tool vs hand coding (tools give metadata, lineage, connectivity, parallelism, maintainability; hand coding gives flexibility/cost); batch vs real-time; **staging** area (flat files, relational, or none), **normalized vs flat staging**, **extract, transform, load vs ELT**.

**34 subsystems, four groups** (memorize the grouping; naming a handful per group impresses):

**Extracting (1-3)**
1. **Data profiling system**: column property, structure, and content analysis (completeness, domains, relationships) before design & ongoing.
2. **Change data capture (CDC) system**: audit columns, timed extracts, full diff compare, **database log scraping/sniffing**, message queue monitoring, triggers.
3. **Extract system**: pulling from sources (files, ODBC, APIs, streams); compress/encrypt/stage; **don't pull more than needed**.

**Cleaning and conforming (4-8)**
4. **Data cleansing system**: quality screens (column, structure, business rules), **quality screen types** (column property, structure, data/value rule screens), responding to failures (pass, reject, stop, **tag**).
5. **Error event schema**: **error event fact table** (one row per screen failure) + **audit dimension**; **screen dimension**, **batch dimension**.
6. **Audit dimension assembler**: attaches metadata (**data quality indicators, batch ID, source, overall quality score**) to fact rows.
7. **Deduplication system**: **match** (survivorship) rules; **single vs multiple "golden" records**; fuzzy matching; MDM link.
8. **Conforming system**: standardize attributes across sources to produce **conformed dimensions & facts**; **dimension manager** governance; typical flow: standardize → match → survive → publish.

**Delivering (9-21)**
9. **Slowly changing dimension manager**: implements SCD types 1,2,3,... including **hash comparisons** for change detection.
10. **Surrogate key generator**: independent of DB identity (or via sequence); **cache of natural → surrogate mappings**.
11. **Hierarchy manager**: fixed/ragged hierarchies; **bridge table** construction.
12. **Special dimensions manager**: date/time dimension generation, **junk dimension** builders, **mini-dimensions**, **shrunken subset** dims, **small static dims**, **user-maintained dims**.
13. **Fact table builders**: **transaction**, **periodic snapshot**, **accumulating snapshot** builders (accumulating = updates).
14. **Surrogate key pipeline**: replace natural keys in incoming fact rows with dimension surrogate keys; **in-memory lookups**; handle **missing dimension rows (inferred members)** and **SCD2 date-effective lookup**; referential-integrity check.
15. **Multivalued dimension bridge table builder**: group key assignment, weights.
16. **Late arriving data handler**: late facts (assign proper historical SK), late dimension rows (inferred members, Type 1/2 fix-up).
17. **Dimension manager system**: central authority creating/publishing **conformed dimensions**, versioned, replicated to fact providers.
18. **Fact provider system**: consumes conformed dimensions, ensures facts use current SKs, **manages fact table loads** in line with dimension versions.
19. **Aggregate builder**: build aggregate fact tables/aggregates **with conformed shrunken dimensions**; keep consistent; **aggregate navigator** use.
20. **OLAP cube builder**: loading cubes from stars; **handling SCDs and dimension changes** (Type 1 changes force reprocessing).
21. **Data propagation manager**: delivering data to downstream/external parties, **data sharing**, replication, extracts for other systems.

**Managing (22-34)**
22. **Job scheduler**: dependencies, restarts, SLAs, calendars/triggers.
23. **Backup system**: staging backups, **archiving**, retaining data for audit & reload.
24. **Recovery and restart system**: **idempotent** jobs, restart points, **commit logic**, rollback; **fact surrogate keys** help restart.
25. **Version control system**: code and metadata under source control.
26. **Version migration system**: promote dev → test → prod.
27. **Workflow monitor**: track job status, durations, volumes; compare to baselines.
28. **Sorting system**: efficient sorts as **big ETL performance lever** (sort-merge).
29. **Lineage and dependency analyzer**: **data lineage (backward)** & **dependency (forward)** analysis for impact.
30. **Problem escalation system**: alerts/notifications, runbooks, tiers of support.
31. **Parallelizing/pipelining system**: leveraging multi-core/partitions, **pipeline** transforms (no landing between steps).
32. **Security system**: access controls, **encryption** in motion and at rest, segregation of duties.
33. **Compliance manager**: **provable data lineage and custody (data provenance)**, immutable archives of **sources and results**, change tracking for regulated reports.
34. **Metadata repository**: business, technical, and **process (operational) metadata**; auto-collected by tools.

**Key ETL techniques in the chapter**
- **Delivering dimension tables**: the **natural key → SK** assign; **change detection** (compare each attribute, or **CRC/hash** of attribute set); **Type 1/2 processing flows**; **inferred members**.
- **Delivering fact tables**: **dimension lookups** (SK pipeline), **new fact**, **updated fact (accumulating)**, **deleted/changed late facts**, **fact table surrogate keys**, **bulk loading** (disable indexes/partition swap), **incremental** loads, **loading in parallel**, **partition exchange** for aggregates.
- **Handling late-arriving data**, **dimension "type" problems**.
- **Real-time ETL**: **real-time partition** (hot partition) in fact tables, micro-batch, trickle feeds, **EAI/ESB**; trade-offs vs data integrity/ conformed dimension timing.
- **Data quality**: **screens with severity**; **error event schema**.
- **Performance**: extract only needed columns, **parallel/partitioned processing**, **pipelining**, **in-database (ELT)** transforms where appropriate, **minimizing logging** during bulk loads, **drop/rebuild indexes** when loading large fact tables, **partition**-based loads, **avoid updates** (use insert-only + SCD2 where possible).

### Chapter 20: ETL System Design and Development Process and Tasks
**Process**: **Develop the ETL plan** → **develop default strategies** (extract, DQ, archive, error handling) → **drill down by target table** (source-to-target mappings, **logical data map**) → **develop ETL specification**.
**Phases**:
- **Plan**: high-level plan (data flow diagram), **choose ETL tool**, default strategies for **extraction, DQ, change capture, archive, error handling, metadata**.
- **Develop one-time historic loads** (dimensions first, then facts; **dimension history** built from source history for SCD2) and **incremental/delta processes**.
- **Dimension table processing**: **historical load with Type 2 reconstruction** (using source change history), **incremental** logic.
- **Fact table processing**: initial historical load (often huge: **partitioned, parallel**); incremental; **late-arrival**; **fact table "restatement"** reprocessing.
- **Aggregate and cube** builds; **BI deliverables**.
- **Operations**: **scheduling**, **monitoring**, **restart/recovery**, **performance tuning**, **support** (problem escalation), **change management**.
- **Testing**: unit, integration, system, **data quality tests**, **reconciliation** (counts, sums, balances against sources), user acceptance testing, performance tests.
- **Documentation**: source-to-target, logical data map, ETL specs, runbooks.
- **Logical data map**: for each target column: source system/table/column, transformation logic, **SCD type**, data type, DQ rules; the central artifact of ETL design.

### Chapter 21: Big Data Analytics
**Context**: Hadoop/HDFS, MapReduce, Hive/Impala, NoSQL, JSON, unstructured and semi-structured data, **schema-on-read**.
**Key ideas** (the book's "best practices" for big data analytics and dimensional modeling)
- **Big data doesn't replace the warehouse**; **Hadoop as another data source/platform** within the DW/BI architecture, extending the **data warehouse environment**; relational DW & Hadoop coexist.
- **Extended architecture**: raw landing (HDFS) → **ETL/ELT** → relational/dimensional **presentation** or **Hive tables**; **SQL on Hadoop**.
- **Data science/analytics vs BI**: exploratory analysis, **ML**, **behavior analysis** (clickstream, sensor, social), often **schema-on-read**; rationalize **when** to impose structure (**late-binding**).
- **Think dimensionally**: *divide the world into dimensions and facts*; even with big data, **identify entities (dimensions)** and **measurements (facts)**; **conform dimensions** to integrate big data with the enterprise DW.
- **Best practices (paraphrased)**:
  - Think dimensionally: separate **descriptions** from **measurements**.
  - **Integrate** separate data sources with **conformed dimensions** (e.g., customer, product).
  - **Anchor all dimensions with durable surrogate keys**.
  - Expect to **integrate structured and unstructured data**.
  - Use **JSON/ flexible schemas** judiciously; extract attributes into dimensions when they stabilize ("**schema evolution**").
  - Declare the **grain**: even in log-like big data.
  - Use **latency-appropriate** architectures (streaming, micro-batch).
  - Provide **a bridge** between data science (exploration) and production BI with **governance, data quality, metadata**.
  - **Don't forget data governance/privacy** with sensitive big data.
- **Sensors/IoT, machine data, log data** as high-volume **transaction/event** facts.
- **Text analytics**, **sentiment** as outputs → **dimensional attributes** or facts.
- **Analytic sandboxes**, **data science** workflows.

*Interview angles*: "Where does Hadoop/lakehouse fit with Kimball?" → complementary: lake for raw/semi-structured/ML, dimensional layer for curated, governed, conformed analytics. "What changes about modeling?" → compute & storage cheap, **wide denormalized/OBT** sometimes OK in columnar engines, but conformed dimensions & grain discipline still matter.

---

## Part 6. The Enterprise Bus Matrix (design, communication, governance)

|  | Date | Product | Store | Promotion | Customer | Employee | Supplier | Warehouse |
|---|:-:|:-:|:-:|:-:|:-:|:-:|:-:|:-:|
| Retail POS sales | ✔ | ✔ | ✔ | ✔ | ✔ | ✔ | | |
| Inventory snapshot | ✔ | ✔ | ✔ | | | | | ✔ |
| Purchase orders | ✔ | ✔ | | | | ✔ | ✔ | ✔ |
| Order fulfillment | ✔ | ✔ | | ✔ | ✔ | ✔ | | ✔ |

- **Rows = business processes** (or fact tables). **Columns = conformed dimensions**.
- Use it to **prioritize** (with stakeholders), **plan incremental delivery**, **communicate**, **govern** conformed dimensions (data stewardship), and to see **drill-across opportunities**.
- **Detailed matrix** adds grain, facts, dimension roles.
- **Conformance rules**: identical keys/attributes/values (or strict subset); governed by **data stewards** who agree on definitions; **agile conformance**: start with a few key conformed dimensions (customer, product, date) and evolve; conformed **facts** (same definition & units).
- **Handling nonconformed requests**: if departments won't agree, compromise by **conforming at a rolled-up** level (shrunken) or **build separate dims with a mapping**.

---

## Part 7. Grain, dimensions and facts: design heuristics

**Declaring grain**: say "one row per ___" in plain English. Examples: *one row per POS line item*, *one row per account per month*, *one row per claim lifecycle*. Don't mix **line-item** and **header** facts in the same table.

**Dimension or fact?**
- Numeric but **used for filtering/grouping and discrete values** (e.g., product price tier, age) → dimension attribute (or band).
- Numeric **continuously valued and used in calculations** → fact.
- Textual → almost always dimension attribute (exceptions: degenerate IDs).
- **Rule of thumb**: if it's a **measurement of an event**, fact; if it's **context**, dimension.

**Too many dimensions?** Combine correlated dims, junk dims, mini-dims, move attributes into existing dims.

**Not enough dimensions?** If you can't answer typical "by what?" questions, you're missing context. Ask "How do business people describe the data from this process?"

**Unknown/N/A members**: keys like -1 "Unknown", -2 "Not Applicable", -3 "Not Yet Known (Future date)".

**Dimension keys in fact tables should be NOT NULL** and enforced by ETL checks (RI often validated in ETL rather than DB constraints for load speed).

**Fact table orientation**: prefer **many narrow rows** to few wide ones when facts are sparse; prefer **single fact table** when facts share grain and dimensionality.

---

## Part 8. Common patterns and "gotcha" Q&A

1. **Degenerate dimension vs junk dimension**: degenerate = identifier stored in fact (no table); junk = combined low-cardinality flags in a dimension table.
2. **Role-playing vs outrigger**: role-playing = same dimension used multiple times *directly* from the fact via different FKs/views; outrigger = dimension referenced *from another dimension*.
3. **Bridge table vs factless fact table**: bridge resolves many-to-many *between a fact/dimension and a dimension* (no measure; used for joins/weights); factless records events/coverage *as the fact table*.
4. **Mini-dimension vs junk**: mini-dimension = fast-changing attributes split from a big dimension (banded demographic profile); junk = unrelated flags merged to reduce clutter.
5. **Periodic snapshot vs accumulating snapshot**: periodic = one row per entity per period, never updated; accumulating = one row per lifecycle, updated.
6. **Why not just use natural keys?** Source changes, reuse, multi-source collisions, SCD2 needs multiple rows per entity, performance, handling unknown/inferred rows.
7. **Why store ratios as non-additive?** Store numerator/denominator.
8. **Multi-valued dimension double counting**: use weighting factors or restrict to a single value, or present "impact" (unweighted) vs "allocated" (weighted) reports.
9. **Fact table with no facts?** Factless.
10. **How do you model a many-to-many between fact and dimension?** Bridge table w/ group key + weights, or break into finer grain (e.g., one row per fact × diagnosis).
11. **Late-arriving dimension?** Insert inferred member; later update.
12. **Dimension changes affecting historical facts** (e.g., product reclassification): Type 1 (rewrite), Type 2 (preserve), Type 6/7 (both).
13. **Does Kimball allow normalization?** In the ETL staging area yes; in the presentation area no (except sparingly, outriggers).
14. **Is a star schema still relevant with columnar cloud DWs?** Yes: conformed dimensions, grain discipline, understandability, governance, consistent metrics remain; physical performance concerns relax (e.g., OBT can be fine as a downstream mart) but semantic design still matters.

---

## Part 9. Essential SQL patterns for interviews

**Date dimension generation (Postgres-style)**
```sql
INSERT INTO dim_date (date_key, full_date, year, quarter, month, month_name,
                      day_of_week, is_weekend, is_holiday)
SELECT TO_CHAR(d,'YYYYMMDD')::int, d,
       EXTRACT(year FROM d), EXTRACT(quarter FROM d), EXTRACT(month FROM d),
       TO_CHAR(d,'Month'), EXTRACT(isodow FROM d),
       EXTRACT(isodow FROM d) IN (6,7), FALSE
FROM generate_series('2015-01-01'::date, '2040-12-31', interval '1 day') g(d);
```

**Typical star query**
```sql
SELECT d.calendar_month, p.category, s.region,
       SUM(f.extended_sales_amount)   AS sales,
       SUM(f.extended_gross_profit)   AS gross_profit
FROM   fact_sales f
JOIN   dim_date d    ON f.date_key    = d.date_key
JOIN   dim_product p ON f.product_key = p.product_key
JOIN   dim_store s   ON f.store_key   = s.store_key
WHERE  d.calendar_year = 2024 AND p.department = 'Grocery'
GROUP  BY d.calendar_month, p.category, s.region;
```

**Drill across (two facts, conformed dims, merge on row headers)**
```sql
WITH s AS (
  SELECT p.product_key, d.month_key, SUM(f.sales_qty) AS qty_sold
  FROM fact_sales f JOIN dim_product p USING (product_key)
                    JOIN dim_date d    USING (date_key)
  GROUP BY p.product_key, d.month_key),
i AS (
  SELECT p.product_key, d.month_key, AVG(f.qty_on_hand) AS avg_on_hand
  FROM fact_inventory f JOIN dim_product p USING (product_key)
                        JOIN dim_date d    USING (date_key)
  GROUP BY p.product_key, d.month_key)
SELECT COALESCE(s.product_key,i.product_key) AS product_key,
       COALESCE(s.month_key,i.month_key)     AS month_key,
       s.qty_sold, i.avg_on_hand,
       s.qty_sold / NULLIF(i.avg_on_hand,0) AS turn_ratio
FROM s FULL OUTER JOIN i USING (product_key, month_key);
```

**Promotion lift / coverage ("products on promotion that didn't sell")**
```sql
SELECT c.product_key
FROM fact_promo_coverage c
WHERE c.promotion_key = :promo AND c.date_key = :d AND c.store_key = :s
  AND NOT EXISTS (
    SELECT 1 FROM fact_sales f
    WHERE f.product_key = c.product_key AND f.date_key = c.date_key
      AND f.store_key = c.store_key AND f.promotion_key = c.promotion_key);
```

**Surrogate key lookup for facts with SCD2 (date-effective)**
```sql
INSERT INTO fact_sales (date_key, customer_key, product_key, qty, amount)
SELECT d.date_key,
       COALESCE(c.customer_key, -1),            -- unknown member
       COALESCE(p.product_key,  -1),
       s.qty, s.amount
FROM stg_sales s
JOIN dim_date d ON d.full_date = s.sale_date
LEFT JOIN dim_customer c
   ON c.customer_id = s.customer_id
  AND s.sale_date BETWEEN c.effective_date AND c.expiration_date
LEFT JOIN dim_product p
   ON p.sku = s.sku AND p.current_flag = 'Y';
```

**Bridge table with weighting factors**
```sql
-- Weighted revenue by diagnosis, no double counting
SELECT dx.diagnosis_name, SUM(f.charge_amount * b.weighting_factor) AS weighted_charges
FROM fact_billing f
JOIN bridge_dx_group b ON b.dx_group_key = f.dx_group_key
JOIN dim_diagnosis dx  ON dx.diagnosis_key = b.diagnosis_key
GROUP BY dx.diagnosis_name;
```

**Accumulating snapshot update (milestone arrives)**
```sql
UPDATE fact_order_pipeline f
SET    ship_date_key = :ship_dt,
       order_to_ship_lag_days = :lag
WHERE  f.order_number = :ord AND f.order_line = :line;
```

**Semi-additive**: see inventory example (`AVG` over time or filter to period end).

**Window functions** often complement star queries (running totals, rank, retention), but the *model* decides whether the question is easy.

---

## Part 10. Kimball in the modern data stack

| Kimball concept | Modern equivalent |
|---|---|
| Staging area (ETL back room) | Raw / bronze layer in lake or warehouse; ELT |
| ETL subsystems | dbt models, Airflow/Dagster orchestration, Fivetran/Airbyte ingest, DQ tests (dbt tests, Great Expectations, Soda) |
| Presentation area (dimensional) | Gold / marts layer (star schemas) in Snowflake/BigQuery/Redshift/Databricks |
| SCD Type 2 | dbt snapshots; MERGE/CDC; Delta/Iceberg time travel doesn't replace Type 2 semantics |
| Surrogate keys | Hash keys (`md5/sha` of natural key + effective date) or sequences |
| Audit dimension | `_loaded_at`, `_batch_id`, `_source_file`, test results |
| Conformed dimensions / bus matrix | Shared `dim_*` models + **semantic layer / metrics layer** (dbt Semantic Layer, LookML, Cube) |
| Aggregates | Materialized views, incremental models, cube/OLAP engines (Druid, ClickHouse) |
| Real-time | Streaming ingest (Kafka, Flink, Snowpipe), CDC (Debezium) |
| Data lineage | Catalog/lineage tools (dbt docs, OpenLineage, DataHub) |

**Trade-off talking points**
- **Columnar MPP storage** makes wide denormalized tables cheap; **OBT** (one big table) is fine for a *consumption* layer, but it hurts reuse/conformance if used as the *only* model.
- **Data Vault** (hubs, links, satellites) is a raw integration/historization layer, auditable and parallel-load friendly; Kimball-style marts are commonly built **on top** for consumption.
- **Medallion (bronze/silver/gold)** ≈ staging → conformed/cleaned → dimensional marts.
- **Storage is cheap → append-only/insert-only designs** are friendlier than updates; accumulating snapshots (updates) can be modeled via **immutable event log + derived pipeline table** (rebuild).
- **Schema-on-read** doesn't eliminate the need for grain and conformed definitions.

---

## Part 11. Design exercises (practice + model answers)

### Exercise A: Ride-share (Uber-like)
- **Process**: Trips (and separately payments, driver supply).
- **Grain**: one row per completed trip (also consider requested-trip pipeline as accumulating snapshot).
- **Dimensions**: Date (request/pickup/dropoff roles), Time of day, Rider, Driver (SCD2), Vehicle, Pickup location & Dropoff location (role-playing geography), Trip type/product (UberX etc.), Promotion, Payment method, City/market (shrunken), **Weather** (outrigger/optional).
- **Facts**: distance, duration, fare, surge multiplier (non-additive), tip, tolls, driver payout, platform fee (additive), wait time, ETA error.
- **Degenerate**: trip ID.
- **Accumulating snapshot**: request → accept → pickup → dropoff → payment with lags.
- **Extras**: late-arriving tips/adjustments (transaction adjustment rows), multi-currency, rider/driver conformed dims, driver supply snapshot (driver-hours online per city per hour).

### Exercise B: SaaS subscriptions
- **Facts**: subscription **periodic snapshot** (MRR per customer per month), **transaction facts** (invoice lines, payments), **events** (logins, feature usage → transaction/factless), **accumulating snapshot** for trial-to-paid lifecycle.
- **Dimensions**: Customer/Account (Type 2; hierarchy for parent/child), Plan (Type 2), Date, Sales Rep, Channel, Region, Currency.
- **MRR movements** (new, expansion, contraction, churn) via a **transaction fact of MRR changes** from which snapshot is derived.
- Churn/cohorts via **behavior study groups**.

### Exercise C: E-commerce order → fulfillment
Reuse Chapter 6 + 15: order line transaction, shipment line, return line; accumulating snapshot for fulfillment; conformed customer/product/date; clickstream tied via session and customer.

### Exercise D: Hospital
Claim line facts with bridge to diagnoses, provider roles, patient SCD2, encounter accumulating snapshot, clinical observations via measure type dimension.

### Exercise E: Gym memberships / subscriptions
Member dimension (Type 2), membership snapshot, check-in factless events, class bookings (coverage + event), freezes (timespan).

For each: state **process → grain → dimensions → facts**, then **hierarchies/SCD decisions**, **degenerate dims**, **additivity issues**, **conformed dims to share**, and **at least two questions the model can answer plus one it can't**.

---

## Part 12. Rapid-fire flashcards (cover answers and test yourself)

1. Four steps of design? **Process, grain, dimensions, facts.**
2. Four components of Kimball architecture? **Source systems, ETL system, presentation area, BI applications.**
3. What must the presentation area contain? **Dimensional, atomic data, conformed/bus-compliant.**
4. Fact types by additivity? **Additive, semi-additive, non-additive.**
5. Transaction vs periodic vs accumulating? **Event / status per period / lifecycle with updates.**
6. Natural vs surrogate vs durable key? **Source's / DW integer / persistent supernatural.**
7. What's the date dimension's key exception? **Smart YYYYMMDD key allowed.**
8. Junk dimension? **Combined low-cardinality flags.**
9. Degenerate dimension? **ID in fact with no table.**
10. Role-playing dimension? **Same dimension, multiple roles (views).**
11. Conformed dimension? **Same meaning/attributes across facts; enables drill across.**
12. Shrunken dimension? **Subset (rolled-up) of a base dimension.**
13. Mini-dimension? **Split-out fast-changing attributes, SCD type 4.**
14. SCD types? **0 retain, 1 overwrite, 2 new row, 3 new column, 4 mini-dim, 5 mini-dim+Type1 outrigger, 6 hybrid 1+2+3, 7 dual type 1/2.**
15. Bridge table? **Many-to-many resolver with weighting factors; also for ragged hierarchies.**
16. Factless fact table kinds? **Event, coverage.**
17. Audit dimension? **Metadata (ETL batch, DQ) on fact rows.**
18. Header/line? **Allocate header facts to lines.**
19. Centipede? **Fact table with too many FKs from normalized hierarchies.**
20. Drill across? **Separate queries per fact, merge on conformed row headers.**
21. Bus matrix? **Processes × conformed dimensions.**
22. Value chain? **Sequence of business processes, each a fact table.**
23. Late-arriving fact? **Fact arrives after event; assign historical dimension version.**
24. Late-arriving dimension? **Inferred member placeholder, later update.**
25. Inferred member? **Dimension row created from fact data before true dimension data arrives.**
26. ETL 4 groups of subsystems? **Extract (3), Clean/Conform (5), Deliver (13), Manage (13) = 34.**
27. Lifecycle tracks? **Technology, Data, BI Applications.**
28. Why avoid snowflaking? **Complexity, extra joins, negligible storage savings.**
29. Why avoid storing ratios? **Non-additive; store components.**
30. Grain best practice? **Atomic level.**
31. Why not null FKs? **Breaks inner joins & loses rows; use Unknown row.**
32. Aggregates must? **Use conformed shrunken dimensions and reconcile to atomic.**
33. Real-time in Kimball? **Hot partition, micro-batch, relaxed conformance trade-offs.**
34. Timespan fact table? **Facts valid over a range (effective/expiration dates).**
35. Measure type dimension? **Fact name dimension for sparse/varied measures (one value column).**
36. Step dimension? **Position in a sequential process.**
37. Behavior study group? **Frozen cohort keys table to use as dimension filter.**
38. Hot swappable dimension? **Alternate dimension variants swapped via view.**
39. Conformed fact? **Same definition/units across fact tables.**
40. Consolidated fact table? **Facts from multiple processes at same grain in one table.**

---

## Part 13. 40 likely interview questions with concise model answers

**Conceptual**
1. **What is dimensional modeling and why use it?** Design technique optimized for query performance & business understanding using facts & dimensions; simple, extensible, aligned with how people ask questions.
2. **Star vs snowflake?** Star: denormalized dims; snowflake: normalized dims. Prefer star for simplicity/performance; use snowflake/outriggers sparingly (e.g., large sparse sub-dimensions) or for tool constraints.
3. **Kimball vs Inmon?** See Part 1.3.
4. **What's grain and why declare it first?** One-row definition; guarantees consistency, prevents mixing and double counting, determines dimensions and facts.
5. **Why atomic grain?** Unlimited query flexibility; summaries can be derived; supports unanticipated questions; avoid rework.
6. **Explain additive, semi-additive, non-additive facts.** Part 1.5.
7. **Explain SCD types 1, 2, 3.** Part 3.
8. **When Type 4/5/6/7?** Part 3.
9. **Surrogate keys: why?** Isolate source changes, support SCD2, integration, unknowns, performance.
10. **Degenerate dimension example.** Order number in order-line fact.
11. **Junk dimension: when?** Several low-cardinality flags/codes that don't fit dims; avoid dozens of columns/dimensions.
12. **Role-playing dimension example.** Date as order/ship/delivery.
13. **Conformed dimension: how do you enforce conformance?** Governance with data stewards, shared dimension build by dimension manager ETL, bus matrix, naming, and testing for identical attributes/keys.
14. **What happens when two departments define "customer" differently?** Facilitate to enterprise definition; if impossible, conform at shared attributes, create separate role-specific dims linked by durable key/hierarchy, or separate conformed attributes with mapping, and document differences.
15. **Bridge table: why and how to avoid double counting?** Many-to-many; weights sum to 1; or use distinct counts; or separate unweighted "impact" reporting.
16. **Factless fact table use cases.** Event (attendance), coverage (promotion eligibility, enrollment); analysis via counts and NOT EXISTS.
17. **Accumulating snapshot: when and how?** Pipelines with defined milestones; update row as milestones occur; lags.
18. **How to model hierarchies (fixed vs ragged)?** Fixed: flatten into dimension columns; ragged: bridge table or pathstring (or recursive CTE on parent key as supplementary).
19. **How would you handle late-arriving dimensions/facts?** Part 2.
20. **What is the role of an audit dimension?** Data quality & lineage per fact row.
21. **Why shouldn't you join fact tables directly?** Many-to-many on shared dims creates fan-out (double counting); drill across instead.
22. **How do you handle multiple currencies?** Dual measures (local & reporting), rate source, as-of conversion rules; optionally a currency dimension and rate fact.
23. **How do you handle time zones?** UTC + local time keys; separate date and time-of-day dimensions.
24. **Time-of-day: why separate from date dimension?** Avoid 86,400 × days; separate dimension (minute or second grain) plus date dimension.
25. **Do you put the date as a DATE type in facts?** Prefer FK to date dimension (smart or surrogate) for attribute access; may also keep full timestamp as a fact-level column for exact time.
26. **How do you size a fact table?** Rows = entities × events/frequency × time; consider snapshots' density.
27. **How to design aggregates?** Based on query patterns; shrunken dims; consistent with atomic; automate refresh.

**Practical/scenario**
28. **Design retail sales.** Chapter 3.
29. **Design inventory tracking.** Chapter 4.
30. **Model an order system with header/line.** Chapter 6.
31. **Model customers with changing addresses and demographics.** Type 2 + mini-dimension.
32. **Customer with multiple accounts or accounts with multiple customers?** Bridge with weights/primary holder.
33. **Model employee hierarchy & headcount trends.** Chapter 9.
34. **Model a funnel/clickstream.** Chapter 15 grain & session.
35. **How would you model a subscription business's MRR and churn?** Exercise B.
36. **How to handle deleted records in source?** Soft-delete flag (Type 1/2), keep SKs, fact table reversal rows.
37. **How do you handle corrections (restated facts)?** Reversal + new row (preferred for auditability) or update with audit; for snapshots, rebuild partitions.
38. **How do you load huge fact tables efficiently?** Partitioning, bulk/parallel loads, disable/rebuild indexes, incremental loading with CDC, avoid row-by-row updates, partition swap.
39. **How do you test a dimensional load?** Row counts, sums reconcile to source, uniqueness of SKs, FK integrity, SCD2 continuity (no gaps/overlaps), null checks, DQ screens, regression comparisons.
40. **How do you evolve a model without breaking users?** Add attributes/facts/dimensions at same grain (graceful extensions); never change grain meaning silently; version via views.

---

## Part 14. Behavioral/Process talking points (DW lead/architect interviews)

- **Stakeholder management**: executive sponsor, business champion; prioritization via opportunity/stakeholder matrix; "business-process-centric, not department-centric".
- **Deliver iteratively**: 3-6 month increments each delivering end-to-end value; reuse conformed dims.
- **Data governance/stewardship**: conformed dimension owners; data dictionary; DQ metrics with business.
- **Communicate with the bus matrix**; avoid jargon (say "facts" = measurements; "dimensions" = ways to slice).
- **Handling data quality**: fix at the source when possible; screens; error event schema; business-visible DQ score.
- **Handling disagreement on definitions**: workshop, document, escalate to steering committee, version changes.
- **Documentation**: source-to-target mapping, logical data map, bus matrix, data dictionary.
- **Common failure modes** you can cite: no business sponsorship; unrealistic scope ("boiling the ocean"); ignoring data realities; poor ETL; not delivering BI front-end usability.

---

## Part 15. Study plans

### 7-day plan
| Day | Topics | Output |
|---|---|---|
| 1 | Ch. 1 + Ch. 2 techniques (Parts 1-2) | Flashcards 1-20 |
| 2 | SCD 0-7, fact table types (Parts 3-4) | Write SCD2 MERGE from memory |
| 3 | Ch. 3-6 (retail, inventory, procurement, orders) | Sketch four stars; bus matrix |
| 4 | Ch. 7-10 (accounting, CRM, HR, financial services) | Bridge/hierarchy exercises |
| 5 | Ch. 11-16 skim (telecom ... insurance) | Pattern-recognition table |
| 6 | Ch. 17-20 (lifecycle, modeling process, ETL 34 subsystems) | Recite subsystem groups |
| 7 | Ch. 21 + exercises (Part 11) + mock Q&A (Part 13) | Mock interview aloud |

### Priority reading if time-limited
Chapter 1 (all), Chapter 2 (all), Chapter 3 (all), Chapter 4 (snapshots), Chapter 6 (order mgmt), Chapter 8 (CRM, SCD/mini-dims), Chapter 19 (ETL subsystems), Chapter 17-18 (skim).

### How to practice
1. Pick a business; set a 10-minute timer; do the four steps on paper.
2. Add SCD decisions & hierarchies.
3. Add 2 sample queries and 1 limitation.
4. Compare with this guide's patterns.
5. Explain it aloud as if to a business VP, then to an engineer.

---

## Part 16. One-page cheat sheet

**Process**: Business process → Grain → Dimensions → Facts.
**Fact table**: FKs + numeric measures (+ degenerate dims) at a declared grain.
**Dimension**: surrogate key + wide descriptive attributes; denormalized.
**Additivity**: additive / semi-additive (not over time) / non-additive (store components).
**Fact types**: transaction, periodic snapshot, accumulating snapshot; also factless, aggregate, consolidated, timespan.
**Keys**: surrogate (DW), natural (source), durable (persistent).
**SCD**: 0 retain, 1 overwrite, 2 row, 3 column, 4 mini-dim, 5 mini+outrigger, 6 hybrid, 7 dual views.
**Dimension tricks**: degenerate, junk, role-playing, outrigger, mini, shrunken, bridge, multi-valued, ragged hierarchy bridge/pathstring, audit, text comments, step, measure type, behavior study group, dynamic bands.
**Integration**: conformed dims/facts, bus matrix, drill across, shrunken dims, value chain.
**ETL (34)**: Extract 1-3, Clean/Conform 4-8, Deliver 9-21, Manage 22-34.
**Lifecycle**: Plan → Requirements → (Technology | Data | BI Apps) → Deploy → Maintain/Grow; PM throughout.
**Anti-patterns**: mixed grain, null FKs, centipede, snowflaking everything, report-driven design, stovepipe marts, summary-only data, overusing generic dimensions, ratios stored as facts, YTD facts.
**Golden rules**: atomic grain; conformed dimensions; business-friendly names; descriptive attributes; handle unknowns explicitly; build incrementally; involve the business.

---

## Part 17. Caveats and where this guide may differ from the text

- I wrote this from knowledge of the book rather than from the PDF, so check **exact wording, numbering of Chapter 2 sub-sections, and some chapter-specific examples** against your copy before quoting them in an interview.
- The 34 ETL subsystem names are standard in the book (names above follow the book's list, sometimes paraphrased).
- Some cross-chapter details (e.g., which chapter introduces which technique, exact fact names in the retail schema) can vary slightly between editions; the *concepts* are stable.
- Interviewers rarely test book trivia; they test whether you can **apply the four steps, pick the right fact table type, handle SCDs, and explain conformance**. Practice those out loud.
