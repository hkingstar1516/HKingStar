---
title: "GenAI-Powered Automated Unit Testing, Compilation & Debugging"
summary: A four-stage LangGraph loop that analyses source code, writes unit tests, compiles and runs them, and sends failures back to the LLM until they pass. It covers Go, Python and Java.
category: Agentic AI
tags: [LLMOps & Eval]
status: built
context: Capgemini
role: Pipeline design and build
period: Capgemini Engineering
order: 7
featured: false
stack: [LangGraph, LangChain, Llama 3, Qwen 3, ChromaDB, Tree-sitter, pytest, Langfuse, Git]
metrics:
  - value: "3"
    label: languages supported
    note: Go · Python · Java
  - value: "4-stage"
    label: self-correcting loop
    note: analyse → generate → validate → optimise
  - value: "0"
    label: manual test-writing or debugging steps
problem: Writing, compiling and debugging unit tests by hand takes a large share of developer time.
constraints:
  - Generated tests must actually compile and pass
  - Several languages and build systems
  - Every step traceable for debugging and cost control
built:
  - I built an Analyzer that parses source code with Tree-sitter.
  - I built a Generator that writes tests with the LLM.
  - I built a Validator that compiles and runs them.
  - I built an Optimizer that feeds failures back to the LLM to fix them and raise coverage.
  - I added RAG-based error resolution over Stack Overflow, GitHub and official documentation, so the LLM finds real fixes.
  - I added Langfuse tracing and a coverage dashboard.
flow:
  caption: The loop repeats until tests compile, pass and reach coverage.
  steps:
    - step: Analyzer
      detail: Tree-sitter parse of signatures, types and branches
    - step: Generator
      detail: LLM writes tests grounded in the parse
    - step: Validator
      detail: Compile and run
    - step: Optimizer
      detail: Failures and retrieved fixes go back to the LLM
---
