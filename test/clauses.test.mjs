import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "../docs/app/parse.mjs";
import { templates, templateNames } from "../docs/app/templates.mjs";

// The numbers the blueprints are allowed to write, each with what it asks for in
// the edition its catalog names. A number that is not here has to be looked up in
// that edition first, then added with its title.
const CLAUSES = {
  pci: {
    "Req 1.2": "Network security controls are configured and maintained",
    "Req 1.3": "Network access to and from the cardholder data environment is restricted",
    "Req 2.2": "System components are configured and managed securely",
    "Req 3.5": "The card number is secured wherever it is stored",
    "Req 3.6": "Keys that protect stored account data are secured",
    "Req 3.7": "Key management processes cover the life of a key",
    "Req 4.2": "The card number is protected with strong cryptography in transit",
    "Req 6.2": "Bespoke and custom software is developed securely",
    "Req 6.4": "Public facing web applications are protected against attacks",
    "Req 7.2": "Access is defined and assigned",
    "Req 8.4": "Multi factor authentication secures access to the environment",
    "Req 10.2": "Audit logs are implemented",
    "Req 10.4": "Audit logs are reviewed",
    "Req 11.5": "Intrusions and unexpected file changes are detected",
  },
  swift: {
    "CSCF 1.1": "Swift environment protection",
    "CSCF 1.4": "Restriction of internet access",
    "CSCF 2.1": "Internal data flow security",
    "CSCF 2.3": "System hardening",
    "CSCF 2.6": "Operator session confidentiality and integrity",
    "CSCF 2.10": "Application hardening",
    "CSCF 4.1": "Password policy",
    "CSCF 4.2": "Multi factor authentication",
    "CSCF 5.1": "Logical access control",
    "CSCF 6.4": "Logging and monitoring",
  },
  zerotrust: {
    "800-207 section 3": "The logical components: policy engine, policy administrator, policy enforcement point",
    "800-207 section 3.3": "The trust algorithm of the policy engine",
    "AC-3": "Access enforcement",
    "AC-24": "Access control decisions",
    "AU-6": "Audit record review, analysis and reporting",
    "IA-2": "Identification and authentication of organizational users",
    "IA-3": "Device identification and authentication",
    "IA-4": "Identifier management",
    "IA-5": "Authenticator management",
    "SC-8": "Transmission confidentiality and integrity",
    "SI-5": "Security alerts, advisories and directives",
  },
  hipaa: {
    "164.308(a)(7)(ii)(A)": "Data backup plan",
    "164.312(a)(1)": "Access control",
    "164.312(a)(2)(iv)": "Encryption and decryption",
    "164.312(b)": "Audit controls",
    "164.312(c)(1)": "Integrity",
    "164.312(d)": "Person or entity authentication",
    "164.312(e)(1)": "Transmission security",
  },
  gdpr: {
    "Art. 5": "Principles of processing",
    "Art. 6": "Lawfulness of processing",
    "Art. 7": "Conditions for consent",
    "Art. 17": "Right to erasure",
    "Art. 25": "Data protection by design and by default",
    "Art. 28": "Processor",
    "Art. 30": "Records of processing activities",
    "Art. 32": "Security of processing",
    "Art. 33": "Notification of a breach to the authority",
  },
  soc2: {
    "CC6.1": "Logical access security over protected information",
    "CC6.6": "Threats from outside the system boundary",
    "CC6.7": "Transmission, movement and removal of information",
    "CC7.2": "Monitoring for anomalies",
    "CC8.1": "Change management",
    "A1.2": "Backup and recovery infrastructure",
  },
  iso27001: {
    "A.5.15": "Access control",
    "A.8.2": "Privileged access rights",
    "A.8.5": "Secure authentication",
    "A.8.9": "Configuration management",
    "A.8.12": "Data leakage prevention",
    "A.8.15": "Logging",
    "A.8.16": "Monitoring activities",
    "A.8.20": "Networks security",
    "A.8.21": "Security of network services",
    "A.8.22": "Segregation of networks",
    "A.8.24": "Use of cryptography",
  },
  iec62443: {
    "SR 1.1": "Human user identification and authentication",
    "SR 2.1": "Authorization enforcement",
    "SR 3.1": "Communication integrity",
    "SR 3.4": "Software and information integrity",
    "SR 5.1": "Network segmentation",
    "SR 5.2": "Zone boundary protection",
    "SR 6.2": "Continuous monitoring",
    "SR 7.1": "Denial of service protection",
  },
  nca: {
    "ECC 2-2-3": "Identity and access management, including multi factor and privileged access",
    "ECC 2-3-3": "Protection of systems and processing facilities",
    "ECC 2-5-3": "Networks security, including segmentation",
    "ECC 2-7-2": "Data and information protection",
    "ECC 2-8-3": "Cryptography, including key management",
    "ECC 2-9-3": "Backup and recovery",
    "ECC 2-12-3": "Event logs and monitoring",
    "ECC 2-15-3": "Web application security, including a web application firewall",
  },
  nis2: {
    "Art. 21(2)(b)": "Incident handling",
    "Art. 21(2)(c)": "Business continuity, backup and crisis management",
    "Art. 21(2)(d)": "Supply chain security",
    "Art. 21(2)(e)": "Security in acquisition, development and maintenance",
    "Art. 21(2)(h)": "Cryptography and encryption",
    "Art. 21(2)(i)": "Human resources security, access control and asset management",
    "Art. 21(2)(j)": "Multi factor authentication and secured communications",
    "Art. 23": "Reporting obligations",
  },
  cis: {
    "CIS 3.11": "Encrypt sensitive data at rest",
    "CIS 4.1": "Establish and maintain a secure configuration process",
    "CIS 5.6": "Centralize account management",
    "CIS 6.4": "Require MFA for remote network access",
    "CIS 6.7": "Centralize access control",
    "CIS 6.8": "Define and maintain role based access control",
    "CIS 8.2": "Collect audit logs",
    "CIS 8.9": "Centralize audit logs",
    "CIS 11.2": "Perform automated backups",
    "CIS 12.2": "Establish and maintain a secure network architecture",
    "CIS 13.3": "Deploy a network intrusion detection solution",
    "CIS 13.5": "Manage access control for remote assets",
    "CIS 16.1": "Establish and maintain a secure application development process",
  },
};

// Written only in the example of a change.
const CHANGE_ONLY = { "Req 1.4": "Connections between trusted and untrusted networks are controlled" };

function named(text) {
  const ir = parse(text);
  return new Set([...ir.components, ...ir.flows].flatMap((x) => x.controls));
}

test("every number on a blueprint was looked up in the edition it belongs to", () => {
  for (const name of templateNames) {
    const used = named(templates[name]);
    assert.deepEqual([...used].filter((c) => !CLAUSES[name][c]), [], name);
    assert.deepEqual(Object.keys(CLAUSES[name]).filter((c) => !used.has(c)), [], name + " no longer uses these");
  }
});

test("the examples and the README write the same numbers", () => {
  const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
  for (const name of templateNames) assert.equal(read(`examples/${name}.hisn`).trim(), templates[name].trim(), name);
  for (const file of ["README.md", "skill/SKILL.md", "examples/draft.hisn", "examples/change/before.hisn", "examples/change/after.hisn"]) {
    const written = [...read(file).matchAll(/controls="(Req [^"]+)"/g)].flatMap((m) => [...named(`component a "A" controls="${m[1]}"`)]);
    assert.ok(written.length, file);
    for (const c of written) assert.ok(CLAUSES.pci[c] || CHANGE_ONLY[c], `${file} writes ${c}`);
  }
});
