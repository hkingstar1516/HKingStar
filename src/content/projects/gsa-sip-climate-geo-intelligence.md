---
title: "Location & Climate-Risk Intelligence Platform"
codename: "GSA-SIP"
summary: A location intelligence platform. Drop a pin, draw a box or pick two dates, and it answers about thirty operational questions about that ground, such as what is there, what changed, which hazards threaten it and who else is reporting it. Most answers arrive in under a minute, each with its imagery date, data source and limits. I designed the architecture, wrote the phase plans and designed the interface, and an engineering team built it.
category: Climate & Geo
tags: [Agentic AI, ML Systems]
status: built
context: Independent
role: Architecture, phase plans and UI design, for an engineering team of 15+
period: Mar 2026 – Jul 2026
order: 4
featured: true
stack: [vLLM, PostGIS, TimescaleDB, Qdrant, ArangoDB, MinIO, Sentinel-1 / Sentinel-2, CMIP6, CesiumJS, MapLibre]
metrics:
  - value: "~30"
    label: operational questions answered per map pin
    note: most in under a minute, each with imagery date, data source and limits
  - value: "27"
    label: capabilities behind one endpoint
    note: the same answers reach the map, a plain-language console and outside systems
  - value: "2,344"
    label: assistant questions at a 9.5 s mean, zero errors
    note: one server, one accelerator
  - value: "478,840"
    label: objects found across 1,816 area scans in twelve days
    note: about 145 area scans a day
problem: Insurers, banks, civil-protection teams and infrastructure owners need to know what is on a piece of ground, what changed there and which hazards threaten it. The answers are spread over dozens of satellite, weather and hazard sources, often in a foreign cloud, and a tool that returns an empty answer when it simply could not see is worse than no tool.
constraints:
  - A refusal is a result. When the sensor cannot see, the scene is too cloudy or the signal is too weak, it says so with the measurement
  - Runs on one server, on premises or fully air-gapped, with the database, search index, embeddings and reasoning model inside the client's perimeter
  - Every model output is a candidate for a person to confirm or reject
  - About forty data providers, almost all free and open, and no bundled or synthetic data
built:
  - I wrote the architecture blueprint and the phase plans the team built against, and designed the interface across 15 screens, including the 3D Cesium globe, the 2D MapLibre map, analytics, agent chat, simulation results, portfolio and regulatory reporting, satellite data and the API platform.
  - Plain-English questions. The platform plans which capabilities a question needs, runs them on live data, validates the results, then writes the answer with the capabilities used, the steps and the evidence, in about 30 s for a single-capability question.
  - Earth observation. Objects at a point (aircraft, vehicles, buildings), land change between two dates on Sentinel-2, change under cloud or at night on radar, open water and flooding now, and ships including those not transmitting.
  - Hazard and climate. A ten-peril assessment (flood, earthquake, wildfire, cyclone, landslide, drought, storm surge, urban heat, sea-level rise, wind) in 21 s, a landslide nowcast with a 3-day rainfall forecast, portfolio scoring with a CSV export, climate at 2030 to 2100 under three SSP scenarios and a 24-hour neural wind forecast.
  - Watching and reporting. An autonomous watch of 247 regions every 6, 24 or 72 hours against 19 deterministic anomaly rules, printable alert cards, area sweeps that account for every tile, and climate-disclosure drafts against TCFD, CSRD/ESRS E1, BRSR and SFDR with every passage cited.
  - Evidence. Every answer is stored as a record (plan, execute, validate, write) with its inputs, confidence and limits, in a tamper-evident, hash-chained audit trail. A golden set of 10 stable-truth checks passes 10 of 10.
flow:
  caption: How one question becomes a checked answer.
  steps:
    - step: Ask
      detail: a pin, a box, two dates or a plain-English question
    - step: Plan
      detail: choose which of the 27 capabilities to run
    - step: Run
      detail: live satellite, weather and hazard data
    - step: Validate
      detail: if it could not see, say so with the measurement
    - step: Answer
      detail: capabilities used, steps, evidence, confidence and limits
    - step: Review
      detail: a person confirms or rejects; the decision is stored
decisions:
  - title: A refusal is a result
    body: When the scene is too cloudy, no satellite passed or the signal is too weak, the platform says so and gives the measurement. An empty answer that reads like "nothing found" would be the most dangerous output it could give. Area scans report every tile as "we looked" or "we could not look".
  - title: Confidence you can check
    body: Where a model exists, confidence is a measured skill score; the rainfall-triggered landslide model has a held-out AUC of 0.725. Where no model exists, confidence is capped at 0.72 and labelled heuristic, so a number is never dressed up as more than it is.
  - title: Agents plan and write; data and models do the measuring
    body: The agentic layer decides which capabilities to run and writes the answer, but every figure comes from a capability run on live data. Without the accelerator all geospatial work still runs on CPU at the same accuracy; only the conversational layer and flood-imagery segmentation stop.
  - title: One server inside the client's perimeter
    body: The whole platform runs as 21 containers on a single server, measured on a reference host of 8 vCPU, 32 GB RAM and one 16 GB accelerator, on premises or fully air-gapped, with only seven public data providers reached from outside.
boundary: Decision support for screening. Hazard footprints are screening-grade, a detection stays a candidate until it is seen on two capture dates, climate projections are a screening signal rather than a regulatory figure, and a disclosure draft is drafting input, not a filed or audited disclosure.
next: "Next: a commercial imagery licence for fresh sub-metre monitoring, live runs of the flood solver (built, but switched off on the public deployment), and clustering and failover beyond a single host."
story:
  who: Insurers, banks, civil-protection teams and infrastructure owners who need to understand places and the risks to them.
  situation: They have to answer questions about a site quickly, such as what is parked or standing there, what changed this month and whether a flood, fire or landslide could reach it.
  problem: The answers sit in dozens of satellite, weather and hazard sources, and most tools either need experts or return a blank when the satellite could not see, which looks like "nothing there".
  how:
  - An analyst drops a pin, draws a box or picks two dates, or simply asks a question in plain English.
  - The platform works out which of its 27 capabilities the question needs.
  - It runs them on live data, such as Sentinel radar and optical imagery, terrain, weather and hazard catalogues.
  - If it could not see, for example because of cloud, it says so and shows the measurement.
  - It writes the answer with the evidence, the confidence and the limits, and stores the whole run as a record.
  - A person confirms or rejects what the models found.
  example: For example, an insurer uploads its list of sites. The platform scores each one against ten natural perils in about 8 seconds a site, adds climate projections to 2100 and exports a CSV for the risk register.
  result: Most answers arrive in under a minute, each with its source and limits. In testing, 2,344 assistant questions were answered at a 9.5-second average with zero errors, and area scans found 478,840 objects in twelve days, on one server.
---
