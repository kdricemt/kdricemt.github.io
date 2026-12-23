---
title: "Fault Detection from Intersatellite Ranges Using Redundantly Rigid Graphs"
description: "Detecting clock faults in lunar navigation satellites from inter-satellite ranges, using the theory of rigid graphs."
excerpt: "Fault Detection from Intersatellite Ranges Using Redundantly Rigid Graphs"

---
**With** Daniel Neamati, Prof. Gao (Stanford University) <br>

<div style="text-align: center;">
<img src = "https://dl.dropboxusercontent.com/s/24tnmg7uc25dcy8hujx7d/fault_singular_values.png?rlkey=oah1a2mh3duqhk1111gkd59gw&st=r5p149jw&dl=0"
style="height: 248px; width:717px;">
</div>
<br>
<div style="text-align: center;">
</div>

Navigation systems must be able to detect satellite faults and provide timely alerts when they fail to meet their stated accuracy, which is referred to as integrity monitoring.
I designed a satellite clock fault detection and exclusion algorithm that operates within the lunar navigation satellite constellation. 
By using inter-satellite ranging, it monitors satellite faults without relying on prior ephemeris information or monitoring from lunar surface stations, which are likely not available at the early stages of LunaNet development. 

The proposed method models navigation satellite constellations as graphs, where satellites serve as vertices and inter-satellite links serve as edges.
It detects faults by identifying biases injected into inter-satellite range measurements whenever a satellite’s onboard clock malfunctions.
I proved that we are able to detect fault nodes (satellites with fault clocks) by assessing the realizability of redundantly rigid graphs (graphs that remain rigid after removing any vertex) in 3-D space. 
The process begins by searching for redundantly rigid subgraphs within the constellation graph and then evaluating their realizability by analyzing the singular values of Euclidean distance matrices constructed from the measured inter-satellite ranges.
In the journal paper, we also derive the statistical distribution of the test statistic, and introduce an ephemeris-augmented formulation that extends the method to constellations with sparse inter-satellite links.
This work received the best presentation award at the 2024 ION GNSS+ conference.
 <br><br>

**Related Publications:** 

[J4] Iiyama, K., Neamati, D., Gao, G., “[Satellite Autonomous Clock Fault Monitoring with Inter-Satellite Ranges Using Euclidean Distance Matrices](https://navi.ion.org/content/73/1/navi.764)”, NAVIGATION: Journal of the Institute of Navigation, Vol. 73, No. 1, 2026 [[arXiv](https://arxiv.org/abs/2505.03820)]

[C18] Iiyama, K., Neamati, D., Gao, G., “[Autonomous Constellation Fault Monitoring with Inter-satellite Links: A Rigidity-Based Approach](https://drive.google.com/file/d/17R9aBo8d_QoxkPq_lWgAUoo_GC1VFADL/view)”, Proceedings of the Institute of Navigation GNSS+ conference (ION GNSS+ 2024), 2024, Best Presentation of the Session [[Slides](https://drive.google.com/file/d/1nDlSjQJN9SuKfAlO9FuofAQ3dpk66DKt/view)]

