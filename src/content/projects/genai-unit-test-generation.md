---
title: GenAI unit-test generation, compilation & debugging
summary: A four-stage LangGraph loop that analyses source code, writes unit tests, compiles and runs them, and feeds failures back to the LLM until they pass — for Go, Python and Java.
category: Agentic AI
tags: [LLMOps & Eval]
status: built
context: Capgemini
client: Enterprise engineering teams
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
  - An Analyzer that parses source code with Tree-sitter.
  - A Generator that writes tests with the LLM.
  - A Validator that compiles and runs them.
  - An Optimizer that feeds failures back to the LLM to fix them and raise coverage.
  - RAG-based error resolution over Stack Overflow, GitHub and official documentation, so the LLM finds real fixes.
  - Langfuse tracing and a coverage dashboard.
flow:
  caption: The loop repeats until tests compile, pass and reach coverage.
  steps:
    - step: Analyse
      detail: Tree-sitter parse — signatures, types, branches
    - step: Generate
      detail: LLM writes tests grounded in the parse
    - step: Validate
      detail: Compile and run
    - step: Optimise
      detail: Failures + retrieved fixes go back to the LLM
decisions:
  - title: Parse before prompting
    body: Tree-sitter gives the LLM exact signatures and types, which sharply reduces hallucinated APIs in generated tests.
  - title: Retrieve fixes instead of guessing
    body: Most compiler and runtime errors are known problems. Retrieving real fixes from documentation and Q&A beats asking the model to guess.
  - title: Trace every stage
    body: Langfuse traces show which stage loops and why, which keeps cost and debugging under control.
---
