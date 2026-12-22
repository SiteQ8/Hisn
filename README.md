<!-- logo -->
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/about/logo-dark.svg">
    <img src="docs/about/logo.svg" height="84" alt="Hisn">
  </picture>
</p>
<!-- /logo -->

# Hisn

Hisn draws a security architecture from a short text and then reviews it. You name
the zones, the components in them and the data that moves between them. Hisn draws
the walls, the crossings and the controls, and lists every place that names no
control. The result is one HTML file that opens anywhere, with no server and
nothing to install.

**Open it in the browser: https://siteq8.github.io/Hisn/**

![The cardholder data environment of PCI DSS, drawn by Hisn](docs/pci.png)

How to read a drawing:

- Zones stand from the least trusted to the most trusted, and the wall gets thicker
  as trust rises.
- The color of a flow is the class of the data it carries.
- An opening in a wall is where a flow crosses it. A flow goes round the zones it
  does not enter.
- **A dashed flow names no control.**

## Blueprints to start from

| Name | Blueprint |
| --- | --- |
| `pci` | [PCI DSS cardholder data environment](docs/pci.png), with requirement references |
| `swift` | [SWIFT customer security programme secure zone](docs/swift.png), with CSCF references |
| `zerotrust` | [Zero trust architecture](docs/zerotrust.png), the NIST logical model |
| `hipaa` | [HIPAA security rule ePHI environment](docs/hipaa.png) |
| `gdpr` | [GDPR personal data processing](docs/gdpr.png), with article references |
| `soc2` | [SOC 2 production environment](docs/soc2.png), with trust services criteria |
| `iso27001` | [ISO 27001 information security zones](docs/iso27001.png), with Annex A references |
| `iec62443` | [IEC 62443 zones and conduits](docs/iec62443.png) for industrial control systems |
| `nca` | [NCA essential cybersecurity controls](docs/nca.png), with ECC subdomain references |
| `nis2` | [NIS2 essential entity systems](docs/nis2.png), with Article 21 and 23 references |
| `cis` | [CIS Controls enterprise environment](docs/cis.png) |

```
npx github:SiteQ8/Hisn template pci > cde.hisn
npx github:SiteQ8/Hisn render cde.hisn -o cde.html
```

Each blueprint passes its own review and names every area of its framework's
catalog, so it is also an example of a finished design.

## The review

`hisn check` reports what the drawing leaves out. This is its answer for
[examples/draft.hisn](examples/draft.hisn):

```
$ hisn check examples/draft.hisn

Draft under review  (pci)

  high   Sensitive data moves with no named control
          The flow from Shopper to Checkout app carries cardholder data and names no control.
          fix: Name the control that protects this path, such as the encryption in transit
          or key management requirement your framework uses.

  high   A flow skips a trust tier
          Checkout app reaches Card store directly, crossing more than one trust level in
          a single step.
          fix: Route it through the tier in between, such as a gateway, proxy, or jump host,
          so the crossing has somewhere to be inspected.

  ...

  3 high, 1 medium, 0 low
  controls named on 40% of elements: 1 of 3 components, 1 of 2 flows
  sensitive flows with a named control: 1 of 2
```

![The draft, with the flow that names no control drawn dashed](docs/review.png)

It looks for:

- Cardholder data or secret material that moves with no named control, and personal
  data at a lower severity.
- A flow that crosses more than one trust level in one step. Reaching a gateway,
  firewall, proxy or load balancer does not count, because that is the controlled
  path. A person using a device does not count either.
- A boundary crossing that names no control.
- A data store that holds sensitive data and names no control of its own.
- Sensitive data with nothing that logs or monitors anywhere in the picture.
- Secret material with no key management shown.
- A component in no zone, or a component nothing connects to.

`--strict` exits with an error when a high finding is present, so a blueprint can
hold a pipeline the way a linter does. `--json` prints the findings as data.

### What each framework expects

Hisn carries a list of areas for each framework and says which of them the drawing
never mentions. For the same draft:

```
  PCI DSS coverage: 22% (2 of 9 areas addressed)
    yes  Req 3         Protection of stored account data
    yes  Req 6         Secure systems and protection of public facing applications
    no   Req 1         Network security controls between trusted and untrusted networks
    no   Req 2         Secure configuration of system components
    ...
```

The lists name the family of a requirement and not its sub numbers. Sub numbers move
between versions of a framework, and what matters in a drawing is whether it says
anything about protecting stored data, not whether it says 3.4 or 3.5. A control
answers for an area when it starts with it, so `Req 3.4` answers for `Req 3`.
`hisn controls pci` prints the list of a framework.

### Your own controls

If your framework is not here, or you have a baseline of your own, put it in a JSON
file and review against that:

```
hisn check design.hisn --catalog internal-baseline.json
```

```json
{
  "label": "Internal baseline",
  "controls": [
    { "id": "SEC-1", "title": "Segmentation between tiers" },
    { "id": "SEC-2", "title": "Encryption of data at rest" }
  ]
}
```

[examples/catalogs/internal-baseline.json](examples/catalogs/internal-baseline.json)
is a start, and `hisn controls soc2 --json` prints a built in list in the same shape.

### On paper

`hisn matrix` lists what each named control covers, as markdown or CSV:

```
$ hisn matrix cde.hisn

| Control | Components | Flows |
| --- | --- | --- |
| Req 1.3 | Segmentation firewall | web to fw |
| Req 3.4 | Cardholder data store | fw to app, app to vault |
| Req 3.5 | Key management HSM | app to hsm |
```

`hisn report cde.hisn -o review.md` writes the whole review as a report: a summary,
each finding with its fix, the framework area by area, the zones and their
components, what each control covers, and a place to sign. `--lang ar` writes it in
Arabic.

## Reviewing a change

An architecture changes in a pull request the way code does. `hisn diff` says what
moved, and whether the change made the design weaker:

```
$ hisn diff examples/change/before.hisn examples/change/after.hisn

  zones       0 added, 0 removed, 0 changed
  components  1 added, 0 removed, 1 changed
  flows       1 added, 0 removed, 0 changed

  weaker than before

  high   New: Sensitive data moves with no named control
          The flow from Checkout to Analytics export carries cardholder data and names no control.

  high   New: A store holds sensitive data and names no control
          Analytics export takes part in a flow carrying sensitive data but names no control of its own.

  medium A component lost a control
          Card vault no longer names Req 3.4.

  review went from 0 high, 0 medium  to  2 high, 0 medium
```

It reports a control removed, a zone made less trusted, a component moved somewhere
less trusted, a flow that carries more sensitive data than before, a flow quietly
marked less sensitive, and any finding the earlier revision did not have. Controls
added and findings resolved are listed as improvements.

`-o change.html` draws it: added in green, changed in amber, removed in dashed red.

![A change drawn over both revisions](docs/diff.png)

[examples/ci/blueprint-review.yml](examples/ci/blueprint-review.yml) is a GitHub
Actions workflow that reviews every blueprint in a repository and compares each
changed one with the base branch:

```
npx github:SiteQ8/Hisn check cde.hisn --strict
npx github:SiteQ8/Hisn diff base.hisn cde.hisn --strict
```

## The language

A blueprint is a `.hisn` file. Every line is one statement, text after a hash is a
comment, and labels are in double quotes.

```
title PCI DSS cardholder data environment
framework pci

zone internet "Internet" trust=untrusted
zone dmz "DMZ" trust=dmz
zone cde "Cardholder data environment" trust=secure
zone mgmt "Management" trust=management

component cardholder "Cardholder" zone=internet type=user
component waf "Web application firewall" zone=dmz type=waf controls="Req 6.6"
component fw "Segmentation firewall" zone=cde type=firewall controls="Req 1.2, 1.3"
component app "Payment application" zone=cde type=app controls="Req 6.2"
component vault "Cardholder data store" zone=cde type=db controls="Req 3.4"
component hsm "Key management HSM" zone=cde type=hsm controls="Req 3.5, 3.6"
component siem "Logging and monitoring" zone=mgmt type=siem controls="Req 10.2"

flow cardholder -> waf "HTTPS" data=chd controls="Req 4.1"
flow waf -> fw "into the CDE" data=chd controls="Req 1.3"
flow fw -> app "tokenize" data=chd controls="Req 3.4"
flow app -> vault "store token" data=chd controls="Req 3.4"
flow app -> hsm "encrypt" data=secret controls="Req 3.5"
flow app -> siem "audit log" data=internal controls="Req 10.2"
```

- `title <text>` names the blueprint.
- `framework <name>` picks the list of areas the review uses.
- `zone <id> "Label" trust=<level>` declares a zone. The levels, from the least
  trusted to the most: untrusted, dmz, restricted, secure, management. Two zones may
  share a level.
- `component <id> "Label" [zone=<id>] [type=<type>] [controls="a, b"]` places a
  component. Types: user, internet, firewall, waf, gateway, proxy, lb, server, app,
  api, db, store, queue, hsm, ids, siem, cloud, service.
- `flow <a> -> <b> ["label"] [data=<class>] [controls="a, b"]` draws a flow. Classes:
  public, internal, pii, chd (cardholder data), secret. A component named only in a
  flow is created on its own.
- `direction RL` turns the drawing from right to left, for Arabic and Hebrew labels:
  the least trusted zone stands on the right. The review does not change.

A list of controls names the scheme once, so `controls="Req 3.5, 3.6"` means Req 3.5
and Req 3.6.

## The file it makes

A drawing made by `hisn render` can be panned and zoomed. Click a component to follow
its data, or a finding to see what it is about, and save the drawing as SVG, PNG or a
1200 by 630 card. It is all in the one file.

## Commands

Node 18 or newer.

```
npx github:SiteQ8/Hisn template hipaa > phi.hisn
npx github:SiteQ8/Hisn render phi.hisn -o phi.html --theme light
npx github:SiteQ8/Hisn check phi.hisn --strict
npx github:SiteQ8/Hisn check phi.hisn --catalog internal-baseline.json
npx github:SiteQ8/Hisn controls hipaa
npx github:SiteQ8/Hisn matrix phi.hisn -o coverage.md
npx github:SiteQ8/Hisn report phi.hisn -o review.md
npx github:SiteQ8/Hisn diff old.hisn phi.hisn -o change.html
npx github:SiteQ8/Hisn card phi.hisn -o phi-card.svg
npx github:SiteQ8/Hisn serve --open
```

In a clone, run `node bin/hisn.mjs`. The command line and the page in the browser use
the same engine, in `docs/app`. `node --test` runs the tests.

[skill/SKILL.md](skill/SKILL.md) describes the language and the commands for a coding
assistant, and how to report a review without claiming more than it shows.

## Limits

- A blueprint is a start for a real design and is not evidence of compliance.
- Naming a control records where it belongs in the design. It does not show that the
  control is in place, or that it was done well.
- A clean review means the drawing names a control everywhere the rules look. The
  rules are few and look at structure. They cannot see a misconfiguration, prove
  segmentation or read a running system.
- Full coverage means the drawing mentions each area in the list. The lists hold only
  what a drawing can show, so policy, training, premises and process are left out.
- The control references in the blueprints are illustrations. Check the exact text in
  the framework itself.

<!-- about -->
## The author and the book

<a href="https://cyberingulf.3li.info/"><img src="docs/about/books-en.webp" width="360" align="right" alt="The two books standing side by side, the English textbook in front and the Arabic reference behind it"></a>

Hisn is by [Ali AlEnezi](https://3li.info), a senior security architect in Kuwait who leads security architecture at one of the largest financial institutions in the country and chairs cybersecurity risk committees in the financial sector in Kuwait and the Arabian Gulf.

Its information is used to update his textbook, [Cybersecurity in the Gulf](https://cyberingulf.3li.info/). When a framework changes, its drawing is edited and compared with the one before. The comparison says in a few lines what moved, and the examples in the architecture chapter follow it. It adds:

- What a drawing can show of each framework, and what stays outside it (chapter 4, Laws, Regulations, and Standards)
- Eleven reference drawings to review a design against, among them the cardholder environment and the Saudi ECC (chapter 11, Security Architecture in Practice)
- The NIST zero trust model as a drawing, with its policy engine and its enforcement point (chapter 12, Zero Trust Architecture)
- The zones and conduits of IEC 62443 in a control network (chapter 14, Critical Infrastructure and Operational Technology)

The [About page](https://siteq8.github.io/Hisn/about/) shows where each of these lands in the book.

<br clear="both">

<div dir="rtl">

## عن الأداة والكتاب

<a href="https://gulfcyber.3li.info/"><img src="docs/about/books-ar.webp" width="360" align="left" alt="الكتابان واقفان جنبا إلى جنب، المرجع العربي في الأمام والكتاب الإنجليزي خلفه"></a>

حصن أداة لمهندس الأمن يصف فيها النظام في سطور قليلة، فترسم مناطقه وجدرانها والبيانات التي تنتقل بينها، ثم تبين كل موضع لم يذكر له ضابط.

أعدها [علي العنزي](https://3li.info)، وهو مهندس وقيادي في أمن المعلومات يقود هندسة الأمن في إحدى كبرى المؤسسات المالية في الكويت، ويرأس لجانا لمخاطر الأمن السيبراني في القطاع المالي في الكويت والخليج العربي.

تستخدم معلومات الأداة في تحديث كتابه [«المرجع الخليجي الشامل في الأمن السيبراني»](https://gulfcyber.3li.info/).

حين يتغير إطار يعدل مخططه ويقارن بما قبله، فتبين المقارنة في سطور ما زاد وما ضعف، وعليها تراجع أمثلة فصل المعمارية.

- ما يستطيع الرسم أن يبينه من كل إطار وما يبقى خارجه (الفصل 4، الحوكمة والسياسات والأطر والامتثال)
- نموذج انعدام الثقة الذي وضعه NIST مرسوما، وفيه محرك السياسة ونقطة تطبيقها (الفصل 6، الهوية والمصادقة وإدارة الصلاحيات)
- مناطق IEC 62443 والقنوات بينها في شبكة تحكم صناعي (الفصل 12، أمن الأنظمة الصناعية وإنترنت الأشياء)
- أحد عشر مخططا مرجعيا يراجع عليها التصميم، منها بيئة بيانات البطاقات والضوابط السعودية (الفصل 13، المعمارية الأمنية)

في [صفحة عن الأداة](https://siteq8.github.io/Hisn/about/ar/) موضع كل إضافة من فصول الكتاب.

<br clear="both">

</div>
<!-- /about -->

## License

MIT. See [LICENSE](LICENSE).
