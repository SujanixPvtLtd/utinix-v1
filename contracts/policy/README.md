# contracts/policy

One JSON Schema (2020-12) per policy object: 74 in total (plan Appendix C), named by ID,
e.g. `POL-PF-01.schema.json`. Each declares defaults and bounds; admin forms render from it, so a
field cannot be shown but not stored (admin DNR-41). Values change only through ChangeRequests.
