# Step: chunk

The host archives the completed task into the project-local memory:

- one short summary per task;
- semantic chunks grouped by result, files, checks, and plan;
- keyword index for retrieval;
- a reference to the instruction cell and revision, not a copy of the prompt.

Only the most relevant chunks are recalled into future requests. The full
archive stays in `<project>/.aipilot/memory.db`.
