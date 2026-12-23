---
layout: single
title: "Implementation: From Concept to Reality"
description: "Who is building the Lunar GPS, which questions are open, and how to contribute: LunaNet, international research, LuPNT, conferences, and data."
permalink: /lunar-pnt-primer/implementation/
header:
  og_image: social/lunar_pnt_primer.jpg
author_profile: true
toc: true
toc_label: "On this page"
toc_icon: "cog"
toc_sticky: true
---

{% include primer-nav.html %}

This part looks at how lunar navigation is being built today, which questions are still open, and how you can contribute.

## LunaNet and LANS
**[LunaNet](https://www.nasa.gov/humans-in-space/lunanet-empowering-artemis-with-communications-and-navigation-interoperability/)** is a framework of common standards for lunar communication and navigation, developed by NASA, ESA, and JAXA. The standards are published in the [LunaNet Interoperability Specification](https://www.nasa.gov/directorates/somd/space-communications-navigation-program/lunanet-interoperability-specification/). Its navigation part is the **Lunar Augmented Navigation Service (LANS)**, the "Lunar GPS". Several systems contribute satellites that work together, and each agency has chosen a company to build the first ones:

| System | Agency | First provider |
|---|---|---|
| **[LCRNS](https://www.nasa.gov/goddard/esc/lcrns/)**: Lunar Communications Relay and Navigation Systems | NASA | [Intuitive Machines](https://www.intuitivemachines.com/connect/orbital-segment), [selected in 2024](https://www.nasa.gov/news-release/nasa-selects-lunar-relay-contractor-for-near-space-network-services/) |
| **[LCNS](https://www.esa.int/Applications/Connectivity_and_Secure_Communications/ESA_s_Moonlight_programme_Pioneering_the_path_for_lunar_exploration)**: Lunar Communications and Navigation Services, part of the Moonlight program | ESA | A consortium led by [Telespazio](https://www.telespazio.com/en), under contract since 2024 |
| **[LNSS](https://arkedgespace.com/en/news/2026-07-08_lnss)**: Lunar Navigation Satellite System | JAXA | [ArkEdge Space](https://arkedgespace.com/en), [selected in 2024](https://arkedgespace.com/en/news/2024-11-29_jaxaspacestrategyfund_lnss) to develop a demonstration satellite |
{: style="display: table; width: 100%; white-space: normal;"}

*Providers as of December 2026.*

All of them broadcast the same signal, the **Augmented Forward Signal (AFS)**, in S-band at 2492.028 MHz. A receiver can then combine satellites from different providers, just as a phone combines GPS and Galileo.

## Open Questions
- Which Moon-fixed frame and which definition of lunar time will become the standard?
- How should lunar time be realized, with clocks on the surface or in orbit?
- How can different providers guarantee that their satellites work together safely?
- How should the system grow from a few satellites to a global service?

## LuPNT: The Simulator Behind the Figures
Most of the simulations in this primer were made with [LuPNT](/research/lupnt/), an open-source C++/Python library for lunar PNT research that I helped develop at the [Stanford NAV Lab](https://navlab.stanford.edu/). It covers orbits, reference frames, time scales, GNSS signals at the Moon, and orbit determination. The code is [on GitHub](https://github.com/Stanford-NavLab/LuPNT).

I have not been actively maintaining the repository since I left Stanford. For its latest status, please contact the members of the [NAV Lab](https://navlab.stanford.edu/).

## Research Around the World
Lunar navigation is an international effort. These papers from different countries are good entry points to each topic:

| Topic | Paper | Where |
|---|---|---|
| Using GPS and Galileo at the Moon | [Delépaut et al. (2020)](https://doi.org/10.1016/j.asr.2020.05.018): how many satellites a receiver can use at the Moon's distance | Europe (ESA) |
| First GNSS signals received at the Moon | [Parker et al. (2026)](https://doi.org/10.33012/navi.756): first results of the LuGRE experiment | United States and Italy (NASA, Politecnico di Torino, Italian Space Agency) |
| Plasmasphere | [Cesaroni et al. (2026)](https://doi.org/10.1029/2026GL121811): the plasmasphere and ionosphere observed from the lunar surface with LuGRE data | Italy (INGV, Politecnico di Torino) |
| Plasmasphere | [Prol and Hoque (2021)](https://doi.org/10.3390/rs13081559): modeling the upper ionosphere and plasmasphere from satellite data | Germany (DLR) |
| Constellation design | [Pereira, Reed, and Selva (2022)](https://doi.org/10.33012/navi.504): trading geometry against cost and fuel | United States (Cornell, Texas A&M) |
| Constellation design | [Kang et al. (2025)](https://doi.org/10.33012/2025.19987): a constellation for the whole Moon | South Korea (Seoul National University) |
| LunaNet navigation signal | [Dafesh et al. (2026)](https://ntrs.nasa.gov/citations/20260003089): design and performance of the Augmented Forward Signal | United States (The Aerospace Corporation, for NASA) |
| LunaNet user navigation | [Hartigan and Lightsey (2025)](https://doi.org/10.33012/navi.714): range and range-rate errors in the lunar environment | United States (Georgia Tech) |
| Landing with lunar navigation signals | [Hartigan et al. (2025)](https://doi.org/10.33012/2025.20260): a navigation filter for powered descent with LCRNS | United States (Georgia Tech and partners) |
| Japan's LNSS | [Murata et al. (2022)](https://doi.org/10.33012/2022.18220): the system and its positioning accuracy | Japan (JAXA) |
| Orbits and clocks from GNSS sidelobes | [Iiyama (Ph.D. dissertation)](https://purl.stanford.edu/wx922dp2089): the basis of this primer | United States (Stanford) |
{: style="display: table; width: 100%; white-space: normal;"}

### Slides From the 2026 Cislunar PNT Workshop
Journal papers take time, so slides often show the latest status. These are from the [workshop held in Vienna in February 2026](https://ioag.org/meetings/cislunar2026/), where all presentations are available:

| Topic | Slides | From |
|---|---|---|
| LunaNet | [Interoperability update](https://ioag.org/Cislunar2026/Tuesday/02%20Lunar/1040%20ICG%202026%20Workshop-Day1%201030-1045-LunaNet%20Interoperability%20Updates%20v1.pdf): the navigation services and the plan for the standards | NASA, with ESA and JAXA |
| LCRNS | [Services of NASA's LCRNS](https://ioag.org/Cislunar2026/Tuesday/02%20Lunar/1055%20Jason%20Soloff%202026-02-10%20-%20IM%20LDN%20PNT%20for%20UNOOSA%20%28Reduced%20Size%29.pdf): how the service will grow in stages | Intuitive Machines |
| LCNS | [Moonlight development status](https://ioag.org/Cislunar2026/Tuesday/02%20Lunar/1110%20Moonlight%20Programme%20Development%20Status_ESA%20TPZ_final.pdf): the system and its services | ESA, Telespazio |
| LNSS | [LNSS and the interoperability demonstration](https://ioag.org/Cislunar2026/Tuesday/02%20Lunar/1125%20LNSS_LANS_demo_Cislunar_PNT_Workshop.pdf): using satellites from several providers together | JAXA |
| LNSS | [From technical development to policy](https://ioag.org/Cislunar2026/Thursday/06a%20Lunar%20PNT%20UserTest%20Equipment%20%26%20Technology%20%E2%80%93%20Part%201/1420%2020260212_CisLunar_PNT_WS_AE_Tech.pdf): progress on the demonstration satellite and receivers | ArkEdge Space |
| System design | [Navigation with inter-satellite links](https://ioag.org/Cislunar2026/Thursday/06a%20Lunar%20PNT%20UserTest%20Equipment%20%26%20Technology%20%E2%80%93%20Part%201/1605%20CPNT_2026_Ghosh.pdf): satellites that share measurements and time | Johns Hopkins APL |
| Signals | [Compatible and interoperable signals](https://ioag.org/Cislunar2026/Thursday/05%20Lunar%20PNT%20Spectrum/0915c%20Preliminary%20Design%20of%20Compatible%20and%20Interoperable%20Lunar%20Navigation%20Signals20260206%EF%BC%88%E5%85%AC%E5%BC%80%EF%BC%89.pdf): a preliminary signal design from China | China Academy of Space Technology |
| Reference frames | [Reference frames within LunaNet](https://ioag.org/Cislunar2026/Wednesday/04a%20Lunar%20Reference%20Frame/0930%20ICG%202026%20Workshop-%20Day2%200930-0950-Reference%20Frames%20v1.pdf): what the standard needs to define | NASA, with ESA and JAXA |
| Reference frames | [The International Lunar Reference Frame](https://ioag.org/Cislunar2026/Wednesday/04a%20Lunar%20Reference%20Frame/1140%20Sosnica_Moon_IAG.pdf): a proposed definition and its accuracy | International Association of Geodesy |
| Reference frames | [Lessons from the KPLO mission](https://ioag.org/Cislunar2026/Wednesday/04a%20Lunar%20Reference%20Frame/1010%20KPLO%20Reference%20Frame_mjjeon_260211.pdf): using lunar frames on Korea's first lunar orbiter | KARI |
| Time | [Lunar reference time](https://ioag.org/Cislunar2026/Wednesday/04b%20Sub-session%20Lunar%20Time/1400%20ICG%20IOAG%20workshop%20Lunar%202026%20Tavella.pdf): the path to an international resolution | BIPM |
| Time | Views on how to define lunar time from [NASA](https://ioag.org/Cislunar2026/Wednesday/04b%20Sub-session%20Lunar%20Time/1430a%20ICG%202026%20Workshop-%20Day2%201430-1445-Lunar%20Time%20Scale-NASA%20Perspective%2011Feb2026.pdf), [ESA](https://ioag.org/Cislunar2026/Wednesday/04b%20Sub-session%20Lunar%20Time/1430b%20Lunar%20Reference%20Time%20ESA%E2%80%99s%20Views.pdf), and [JAXA](https://ioag.org/Cislunar2026/Wednesday/04b%20Sub-session%20Lunar%20Time/1430c%20LNSS%20perspective%20on%20lunar%20time_Cislunar_PNT_Workshop.pdf) | NASA, ESA, JAXA |
| Orbit determination | [Using weak GNSS signals](https://ioag.org/Cislunar2026/Friday/06b%20Lunar%20PNT%20UserTest%20Equipment%20%26%20Technology%20%E2%80%93%20Part%202/0900%20China-Biao%20Jin-13%20February-GNSS%20Weak%20Signal-based%20Orbit%20Determination%20Practice.pdf): results from high Earth orbits and plans for the Moon | Space Star Technology (China) |
| Integrity | [Integrity monitoring for LCNS users](https://ioag.org/Cislunar2026/Thursday/06a%20Lunar%20PNT%20UserTest%20Equipment%20%26%20Technology%20%E2%80%93%20Part%201/1625%20CLPNT_Integrity_monitoring_strategies_for_LCNS_users.pdf): comparing strategies for landers and rovers | Royal NLR, ESA |
{: style="display: table; width: 100%; white-space: normal;"}

This is a small selection, not a complete survey. The references in these papers and slides lead to many more.

## How to Contribute
Lunar PNT is a young field, and many of its basic questions are still open. You do not need to work at a space agency to help answer them.

### Ideas for a First Project
- **Work with real data from the Moon.** The LuGRE data set contains GPS and Galileo measurements from lunar orbit and the surface. Try to reproduce a position fix, or compare the signal strength with a model.
- **Extend an example.** Start from the [LuPNT examples](/research/lupnt/), and change the orbits, the number of satellites, or the user's location.
- **Test one assumption.** Take a published result, and check what happens with a worse clock, fewer satellites, or a missing ground station.

### Conferences and Workshops

| Event | When | Why it is relevant |
|---|---|---|
| [ION GNSS+](https://www.ion.org/gnss/) | Every September, in the United States | The main satellite navigation conference, with sessions on lunar PNT |
| [ION ITM](https://www.ion.org/itm/) and [PTTI](https://www.ion.org/ptti/) | Every January, in the United States | Two meetings held together. PTTI focuses on clocks and time transfer |
| [IEEE/ION PLANS](https://www.ion.org/plans/) | Spring of odd-numbered years, in the United States | Navigation systems of all kinds, including inertial and vision-based |
| [NAVITEC](https://navitec.esa.int/) | Every two years, in the Netherlands | ESA's workshop on satellite navigation technology |
| [Workshop on Cislunar PNT](https://www.unoosa.org/oosa/en/ourwork/icg/working-groups/l/CislunarPNT2026.html) | February in 2025 and 2026, in Vienna | Agencies and providers discuss how their lunar systems will work together |
| [IEEE Aerospace Conference](https://aeroconf.org/) | Every March, in Montana | Space systems and mission design |
| [AAS/AIAA conferences](https://www.space-flight.org/) | Every winter and summer | Orbit design and orbit determination |
| [International Astronautical Congress](https://www.iafastro.org/events/iac/) | Every fall, in a different country | All areas of space, with many agencies and companies |
{: style="display: table; width: 100%; white-space: normal;"}

### Journals
- [NAVIGATION](https://navi.ion.org/), the journal of the Institute of Navigation, which is free to read
- [Journal of Guidance, Control, and Dynamics](https://arc.aiaa.org/journal/jgcd)
- [IEEE Transactions on Aerospace and Electronic Systems](https://ieeexplore.ieee.org/xpl/RecentIssue.jsp?punumber=7)
- [GPS Solutions](https://link.springer.com/journal/10291)

### Standards
- [LunaNet Interoperability Specification](https://www.nasa.gov/directorates/somd/space-communications-navigation-program/lunanet-interoperability-specification/): how lunar systems communicate and broadcast navigation signals
- [ICG working groups](https://www.unoosa.org/oosa/en/ourwork/icg/working-groups.html): the United Nations committee where navigation system providers coordinate, including on lunar PNT
- [IAU resolutions](https://www.iau.org/Iau/Iau/Publications/List-of-Resolutions.aspx): the formal definitions of reference systems and time scales, including the lunar ones adopted in 2024
- [CGPM Resolution 6 (2026)](https://www.bipm.org/en/cgpm-2026/resolution-6): the international position on lunar time. It leaves open whether the final time scale will be scaled to match clocks on the surface

### Data, Software, and References
- [Navipedia](https://gssc.esa.int/navipedia/index.php/Main_Page): ESA's encyclopedia of satellite navigation
- [LuGRE data set](https://doi.org/10.5281/zenodo.16411686) and the [paper](https://navi.ion.org/content/73/1/navi.756) with its first results
- [Lunar Orbital Data Explorer](https://ode.rsl.wustl.edu/moon/): lunar maps and terrain models
- [SPICE](https://naif.jpl.nasa.gov/naif/): positions and orientations of the planets, the Moon, and spacecraft, from NASA
- [GMAT](https://github.com/nasa/GMAT), [Orekit](https://www.orekit.org/), and [Basilisk](https://avslab.github.io/basilisk/): open-source software for orbits and spacecraft simulation

{% include primer-nav.html end=true %}

<script src="/assets/js/pnt-demos.js" defer></script>
