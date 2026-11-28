---
title: Climate & geo-intelligence digital twin
codename: GSA-SIP
summary: A sovereign platform that simulates floods, wildfires, cyclones, earthquakes, drought and heat on GPUs, shows them on a live 3D globe and digital twin, and turns the numbers into decision support — on-prem or fully air-gapped.
category: Climate & Geo
tags: [Agentic AI, ML Systems]
status: measured
context: Independent
role: Architecture and core build
order: 4
featured: true
stack: [Delft3D FM / SFINCS, Fourier Neural Operator, TensorRT, CesiumJS, Eclipse Ditto, Kafka, QuestDB, LangGraph, vLLM, Kubernetes]
metrics:
  - value: "< 5 min"
    label: flood simulation, 10 km² at 10 m
    note: P10 / P50 / P90 rasters · A100 pods
  - value: "< 2 s"
    label: what-if inundation update
    note: FNO surrogate · TensorRT p99 < 1 s
  - value: "1,000 / day"
    label: simulation runs, zero failures
    note: sustained over 24 h
  - value: "60 fps"
    label: 3D globe with 15 live layers
    note: CesiumJS · 4K video export
problem: Physical-climate risk, hazard screening and asset monitoring usually arrive as separate tools hosted in a foreign cloud. Teams that hold sensitive asset locations — infrastructure owners, utilities, public agencies — need the physics, the twin and the reporting in one place, on infrastructure they control.
constraints:
  - Sovereign deployment — the customer’s cloud or fully air-gapped
  - Physics stays physics — no hazard number may depend on an LLM
  - Interactive what-if analysis on top of solvers that take minutes per run
  - Open formats (STAC, COG, Zarr) so results never get locked in
built:
  - "A GPU hazard engine with seven hazard models live: riverine and pluvial flood (Delft3D FM, SFINCS, SCHISM), wildfire spread with SAM 2 burn-scar mapping from Sentinel-2, seismic PSHA (OpenQuake as an isolated service), 100-member cyclone track ensembles in under 10 minutes, drought and groundwater stress, urban heat, and coastal sea-level rise to 2100 across four SSP scenarios."
  - A Fourier Neural Operator surrogate trained on 50,000 SFINCS runs, so sea-level, rainfall and wind sliders update the inundation map in under two seconds — physics-checked against the solver.
  - A digital-twin foundation on Eclipse Ditto, created automatically from a portfolio’s asset register, with anomaly-to-alert in under 60 seconds and offline edge sync.
  - IoT and edge ingestion (MQTT, OPC-UA, Modbus, AIS) into Kafka and QuestDB at 10K messages per second — twin update under 1 s, globe update under 2 s end to end.
  - A CesiumJS globe at 60 fps with 15 simultaneous layers — imagery, hazards, risk heat-maps, IoT and live simulation streams.
  - A LangGraph agent layer (FastAPI, vLLM, Langfuse, OPA policies) that routes analysis tasks and drafts reports, with a human approving every warning and report.
flow:
  caption: The value loop — from observation to decision, with observed outcomes fed back into the models.
  steps:
    - step: Observe
      detail: Satellite, sensor and weather feeds land as STAC / COG / Zarr
    - step: Twin
      detail: The affected asset’s digital twin updates live
    - step: Simulate
      detail: GPU physics — or the AI surrogate for instant what-ifs
    - step: Quantify
      detail: Exposure scored per site and per portfolio
    - step: Decide
      detail: Agents draft; an analyst approves alerts and reports
decisions:
  - title: An AI surrogate on top of the physics, not instead of it
    body: Solvers give defensible numbers but take minutes. The FNO surrogate gives instant what-if exploration, and any surrogate result can be re-run through the solver — speed without losing the audit trail.
  - title: Keep LLM agents out of the numbers
    body: Agents orchestrate, explain and draft; they never compute a hazard value or issue a warning. That keeps every figure reproducible and keeps the platform firmly in decision support.
  - title: Copyleft solvers run in isolated containers
    body: Several best-in-class solvers are GPL or AGPL. Running them unmodified behind file and API boundaries — never linked — keeps the platform licence-clean for on-prem delivery.
boundary: Decision support only. Public hazard warnings are issued by the authorised agency, never autonomously, and every figure carries provenance back to its data and model.
next: "Next phase (design target): a complete digital-twin fabric with export to 60+ formats and live OGC / STAC services, an analysis workbench, and new hazards including severe convective storms, volcanic hazard and glacial-lake outburst floods."
---
