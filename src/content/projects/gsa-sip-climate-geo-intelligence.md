---
title: "Sovereign Climate & Geo-Intelligence Platform"
codename: "GSA-SIP"
summary: One platform for climate and natural-hazard risk. It brings flood physics solvers, satellite image analysis, weather and climate data and AI agents together on the customer's own servers. I designed the architecture, wrote the phase plans and designed the interface, and an engineering team built it to that blueprint.
category: Climate & Geo
tags: [Agentic AI, ML Systems]
status: built
context: Independent
role: Architecture, phase plans and UI design, for an engineering team of 15+
period: Mar 2026 – Jul 2026
order: 4
featured: true
stack: [Delft3D FM, SFINCS, HydroMT, CesiumJS, MapLibre, Detectron2, Argo Workflows, KEDA, Kubernetes, vLLM, STAC / COG / Zarr]
metrics:
  - value: "2"
    label: hydraulic solvers wired in
    note: Delft3D FM and SFINCS, producing P10 / P50 / P90 flood-depth maps
  - value: "6"
    label: backend workstreams built to my blueprint
    note: weather & climate, satellite vision, flood simulation, orchestration, agents, security
  - value: "15"
    label: product screens designed
    note: 3D globe, 2D map, simulation, twin & IoT, portfolio, satellite data and more
problem: Physical-climate risk, hazard screening and asset monitoring usually come as separate tools hosted in a foreign cloud. Teams that hold sensitive asset locations, such as infrastructure owners, utilities and public agencies, need the physics, the data and the reporting in one place that they control.
constraints:
  - Sovereign deployment, in the customer’s own cloud or fully air-gapped
  - Physics stays physics. No hazard number may depend on an LLM
  - Open formats (STAC, COG, Zarr) so results never get locked in
  - The simulation scheduling has to be testable without GPUs
built:
  - I wrote the architecture blueprint and the phase plans the team builds against, from the Phase 1 blueprint to the step-by-step simulation plans.
  - I designed the interface across 15 screens, including the 3D Cesium globe, the 2D MapLibre map, analytics, agent chat, simulation results, portfolio and regulatory reporting, digital twin and IoT, satellite (STAC) data, climate AI, load testing, system architecture, billing and the API platform.
  - The flood simulation core, built by the team to that design, runs the Delft3D FM and SFINCS solvers, builds model domains with HydroMT, handles terrain models and adds catastrophe-loss and confidence scoring. It produces P10, P50 and P90 flood-depth maps.
  - Weather and climate data comes from NOAA HRRR forecasts every three hours and CMIP6 climate scenarios. The daily AI weather ensemble is still a stub until GPU runtimes are connected.
  - Satellite image analysis runs on CPU, with segmentation, change detection and Detectron2 damage detection.
  - Simulations are orchestrated on Kubernetes with Argo Workflows and KEDA autoscaling, and the scheduling logic can be tested without GPUs. Hazard, flood, wildfire, water, change-detection and data-fusion agents sit on a vLLM endpoint.
flow:
  caption: The loop the platform is designed around, from observation to decision.
  steps:
    - step: Observe
      detail: Satellite, sensor and weather feeds land as STAC / COG / Zarr
    - step: Simulate
      detail: Delft3D FM or SFINCS physics for the affected area
    - step: Quantify
      detail: Flood depth, loss and confidence per site and portfolio
    - step: Explain
      detail: Agents summarise and draft, never compute the numbers
    - step: Decide
      detail: An analyst approves alerts and reports
decisions:
  - title: Keep LLM agents out of the numbers
    body: Agents orchestrate, explain and draft; they never compute a hazard value or issue a warning. That keeps every figure reproducible and keeps the platform firmly in decision support.
  - title: Copyleft solvers run in isolated containers
    body: Several leading solvers are GPL or AGPL. They run unmodified behind file and API boundaries, never linked, so the platform stays licence-clean for on-prem delivery.
  - title: Simulation-first orchestration
    body: GPU time is expensive and scarce, so the scheduling, retries, checkpoints and credit checks were built to run and be tested on ordinary machines first. The same workflows then run on GPU nodes.
boundary: Decision support only. Public hazard warnings are issued by the authorised agency, never by the platform. Parts of the blueprint are still targets, not measurements.
next: "Still to build from the blueprint: GPU runtimes for the AI weather models, a neural-operator surrogate for instant what-if maps, live digital twins, and the globe's performance target of 60 fps with 15 layers."
story:
  who: Infrastructure owners, utilities, insurers and public agencies that need to understand flood and climate risk at their sites.
  situation: They hold sensitive asset locations and want answers based on physics, not guesses, without sending their data to a foreign cloud.
  problem: Today the physics models, the satellite data and the reporting are separate tools, often hosted abroad, and they need experts to run.
  how:
  - Weather forecasts, climate scenarios and satellite data arrive in open formats.
  - Proven flood models (SFINCS and Delft3D FM) work out how deep the water would get, with a low, a likely and a high estimate.
  - Those depths are turned into expected loss and a confidence score for each site.
  - AI agents explain the results and draft the report, but they never compute the numbers.
  - An analyst approves anything that goes out.
  example: For example, a utility asks how deep a 1-in-100-year flood would be at its substations. The platform builds the model area from terrain data, runs the flood model and returns low, likely and high depths per site, with a draft summary for the analyst to check.
  result: The engineering team built the flood core, the orchestration, the data feeds and the agent services to my blueprint. The AI weather models, instant what-if maps and live digital twins are still to come.
---
