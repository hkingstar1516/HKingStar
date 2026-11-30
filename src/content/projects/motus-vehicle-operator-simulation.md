---
title: "Multi-domain Operations, Training & Unified Simulation"
codename: "MOTUS"
summary: A sovereign synthetic-world platform for training, validation, rehearsal and synthetic data in seven domains, including space, on Unreal Engine 5. I designed the architecture, one deterministic simulation core that trains operators of any vehicle, from car and truck to excavator, aircraft, drone, ship or train, and runs from a desktop or VR trainer up to a full cockpit or motion platform.
category: Simulation & XR
tags: [Agentic AI]
status: design
context: Independent
order: 12
featured: false
stack: [Unreal Engine 5, JSBSim, Project Chrono, PX4, FMI 3.0, CIGI / DIS / HLA, OpenSCENARIO, ROS 2]
metrics:
  - value: "60–1000 Hz"
    label: deterministic fixed-step core
    note: bit-exact record and replay
  - value: "7"
    label: vehicle domains on one core
    note: road · heavy machine · air · sea · rail · space · defence
  - value: "< 50 ms"
    label: motion-cue latency
    note: design target
problem: Full simulators cost millions and cover a single vehicle type. So a training institute buys a different vendor for every domain, while operator and pilot shortages keep growing.
constraints:
  - Never claim a certification it does not hold. Start with desktop and VR procedure trainers.
  - Customers’ validated vehicle dynamics stay on their premises
  - Defence content is limited to driving, crew and emergency procedures, with no weapons
  - AI stays outside the real-time loop
built:
  - I designed a deterministic fixed-step executive (60–1000 Hz), with record and replay, time-warp and multi-node distribution.
  - I designed an Unreal Engine 5 image generator driven over CIGI, with large-world coordinates, volumetric weather, nDisplay, Pixel Streaming and OpenXR VR.
  - Vehicle dynamics come from JSBSim (air), Project Chrono (ground and tracked), PX4 (drones) and in-house maritime 6-DoF and rail traction. Customers can also bring their own model as FMI 3.0 FMUs, run inside an encrypted enclave.
  - An interop fabric for CIGI, DIS, HLA and ROS 2, with OpenSCENARIO and OpenDRIVE scenarios.
  - An AI spine that orchestrates supervisors and specialist agents for scenario generation, instructor copilots, voice ATC and crew, and performance scoring.
layers:
  caption: Domains sit on editions, all powered by one AI spine and one shared core.
  bands:
    - name: Domains
      note: What is being operated
      items: [Road, Heavy machine, Air, Sea, Rail]
    - name: Editions
      note: What the session is for
      items: [Train, Assess, Validate, Rehearse, Generate]
    - name: AI spine
      note: Sovereign, outside the real-time loop
      items: [Agent orchestration, On-prem LLM + RAG, Perception, Scoring]
    - name: Core
      note: Built once, shared by everything
      items: [Fixed-step executive, UE5 image generator, Scenario engine, BYOM enclave, Interop fabric]
    - name: Data & interop
      note: Open standards
      items: [OpenUSD, OpenDRIVE, OpenSCENARIO, FMI 3.0, DIS / HLA]
    - name: Deployment & security
      note: Sovereign by default
      items: [On-prem / air-gapped, SBOM + ML-BOM, Zero-trust identity]
decisions:
  - title: One core for every vehicle
    body: Dynamics are plug-ins. The executive, image generator, scenarios, scoring and instructor station are shared, so a new domain is a module, not a new product.
  - title: Bring-your-own-model via FMI 3.0
    body: OEMs will not hand over validated dynamics. Their FMUs run inside an encrypted enclave on their own premises.
  - title: AI outside the real-time loop
    body: The executive must stay deterministic and replayable. Agents generate scenarios, voice crew and score performance from outside it.
boundary: Desktop and VR procedure and part-task trainers first, with no claim of regulator qualification it does not hold. Defence content covers driving, crew, navigation and emergency procedures only, with no weapons, targeting or fire control, and defence use is subject to an export-control check.
next: "Architecture is complete. The first build phase stands up the shared core with road and heavy-machine trainers."
story:
  who: Training and simulation leads at training institutes, defence and security agencies, space organisations and their prime contractors.
  situation: They train, validate and rehearse people on many kinds of vehicle, from cars and trucks to excavators, aircraft, drones, ships, trains and spacecraft, and they need synthetic data for testing too.
  problem: Full simulators cost millions and each one covers a single vehicle, so institutes buy a different system for every domain.
  how:
  - One simulation core runs every vehicle type, using proven physics engines for air, ground, drones, ships and rail.
  - It scales from a desktop or VR trainer up to a full cockpit on a motion platform.
  - Scenarios use industry standards, so they can be shared and replayed exactly.
  example: For example, an institute uses the same software to train excavator operators in VR one day and drone pilots at a desk the next.
  result: 'This is a design: seven vehicle domains on one core, with motion cues under 50 ms.'
---
