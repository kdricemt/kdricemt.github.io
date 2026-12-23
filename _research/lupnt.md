---
title: "LuPNT: Open Source Simulator for Lunar PNT"
excerpt: "LuPNT: Open Source Simulator for Lunar PNT"
toc: true
toc_label: "On this page"
toc_icon: "cog"
toc_sticky: true
---

**With** Guillem Casadesus Vila, Prof. Gao (Stanford University) <br>

<div style="text-align: center;">
<img src = "https://dl.dropboxusercontent.com/s/goiss9hyd20wlwhb9jawe/LuPNT_background.png?rlkey=i0uhgu5xblq8z7fggc4ykl5t5&st=aqxbl6yy&dl=0" alt="Overview of the lunar PNT scenarios simulated by LuPNT" style="width:100%; max-width:717px;">
</div>
<br>

LuPNT is an open-source C++/Python library for lunar Positioning, Navigation, and Timing (PNT) research, developed at the Stanford NAV Lab. The core is written in C++ for speed, and the Python package `pylupnt` makes it easy to try new ideas and plot results.

[Code on GitHub](https://github.com/Stanford-NavLab/LuPNT){: .btn} [Example notebooks](https://github.com/Stanford-NavLab/LuPNT/tree/main/python/examples){: .btn}

## What It Can Do
- **Orbits:** propagate lunar, Earth, and Mars orbits with high-order gravity, third-body, and solar radiation pressure models
- **Frames and time:** convert between inertial and Moon-fixed frames, and between Earth, barycentric, and lunar time scales
- **GNSS at the Moon:** simulate which GPS and Galileo signals a lunar receiver can track, including ionospheric and plasmaspheric delays
- **Navigation filters:** run orbit determination and time synchronization with Kalman filters, smoothers, and batch least squares
- **System design:** evaluate constellations, fit ephemeris and almanac messages, and simulate rover and lander navigation

## Getting Started
LuPNT is installed from source with [pixi](https://pixi.sh), which also installs the compilers and libraries. The first build downloads about 650 MB of data. The [README](https://github.com/Stanford-NavLab/LuPNT#readme) has the full instructions.

```bash
git clone https://github.com/Stanford-NavLab/LuPNT.git
cd LuPNT
pixi install
pixi run build
pixi run build-py
pixi shell
```

The three examples below are short versions of what the notebooks cover in depth.

## Example 1: Why Lunar Satellites Need Frozen Orbits
Earth's gravity slowly changes the shape of high lunar orbits. At the right combination of eccentricity and inclination, these changes stay bounded, and the orbit is called *frozen*. This code propagates an orbit that is **not** frozen:

```python
import numpy as np
import pylupnt as pnt

t0 = pnt.gregorian_to_time(2027, 1, 1, 0, 0, 0)

# Force model: Moon (2x2 gravity), Earth, and Sun
dyn = pnt.NBodyDynamics()
dyn.set_frame(pnt.MOON_CI)
dyn.set_units(pnt.SI_UNITS)
dyn.add_body(pnt.create_body(pnt.MOON, 2, 2))
dyn.add_body(pnt.create_body(pnt.EARTH))
dyn.add_body(pnt.create_body(pnt.SUN))
dyn.set_integrator(pnt.IntegratorType.RKF45)
params = pnt.IntegratorParams()
params.reltol, params.abstol = 1e-9, 1e-5
dyn.set_integrator_params(params)

# a [m], e, i, RAAN, argument of periapsis, mean anomaly [rad]
# Change the inclination to 51.7 deg to freeze the orbit
coe = np.array([9751e3, 0.6, 75.0 * pnt.RAD, 0.0, 90.0 * pnt.RAD, 0.0])

# The frozen-orbit condition is defined in the Earth orbit plane (OP) frame
rv0 = pnt.convert_frame(t0, pnt.classical_to_cart(coe, pnt.GM_MOON),
                        pnt.MOON_OP, pnt.MOON_CI)
t = t0 + np.arange(0, 62 * pnt.SECS_DAY, 2 * pnt.SECS_HOUR)
rv = dyn.propagate(rv0, t)

elements = np.array([pnt.cart_to_classical(x, pnt.GM_MOON) for x in rv])
perilune = elements[:, 0] * (1 - elements[:, 1]) - pnt.R_MOON
print(f"Perilune altitude: {perilune[0]/1e3:.0f} km -> {perilune[-1]/1e3:.0f} km")
```

<div style="text-align: center;">
<img src = "/images/lupnt/frozen_orbit.svg" alt="Perilune altitude over 200 days. The frozen orbit stays between about 2000 and 2700 km, while the orbit at 75 degrees inclination reaches the surface after 62 days." style="width:100%; max-width:760px;">
</div>

Both orbits start with the same size and shape. The frozen one keeps its perilune (lowest point) between about 2,000 and 2,700 km. The other one hits the Moon after about two months.

Full notebook: [Propagating an ELFO orbit](https://github.com/Stanford-NavLab/LuPNT/blob/main/python/examples/ex1_propagate_orbit.ipynb)

## Example 2: How Fast Does Lunar Time Drift?
Clocks on the Moon tick faster than clocks on Earth. LuPNT converts between the time scales directly:

```python
import numpy as np
import pylupnt as pnt

t0 = pnt.gregorian_to_time(2027, 1, 1, 0, 0, 0)
tt = t0 + np.arange(0, 366, 0.5) * pnt.SECS_DAY     # Terrestrial Time
lt = pnt.convert_time(tt, pnt.Time.TT, pnt.Time.LT)  # Lunar Time

days = (tt - t0) / pnt.SECS_DAY
offset_us = (lt - tt) * 1e6
rate, bias = np.polyfit(days, offset_us, 1)
residual_us = offset_us - (rate * days + bias)
print(f"Drift: {rate:.1f} us/day, periodic part: +/-{np.ptp(residual_us)/2:.0f} us")
```

<div style="text-align: center;">
<img src = "/images/lupnt/lunar_time.svg" alt="Two plots for 2027. Lunar time gains about 20 milliseconds on Earth time over the year. After removing the trend, a monthly oscillation of about 130 microseconds remains." style="width:100%; max-width:760px;">
</div>

Over 2027, lunar time gains about 20 milliseconds. After removing the steady drift, a monthly oscillation of about 130 microseconds remains, mostly from the Moon's motion around the Earth. This uses a lunar time scale that has not been standardized yet, as explained in [Lunar Time Scales](/research/lunar_time/).

Full notebook: [Relativistic time conversions](https://github.com/Stanford-NavLab/LuPNT/blob/main/python/examples/ex2_time_conversions.ipynb)

## Example 3: Comparing Lunar Constellations
Where should navigation satellites go? This example compares two constellations of 16 satellites with the same 24-hour period, arranged in four orbital planes:

- **South-favoring ELFOs:** elliptical frozen orbits (55° inclination) whose high points are over the south
- **Global circular orbits:** a Walker constellation of circular frozen orbits (39° inclination)

A user needs at least four satellites in view. The **geometric dilution of precision (GDOP)** then tells how much the satellite geometry amplifies measurement errors, so lower is better. Drag the plots to rotate them.

<div class="pnt-demo" data-demo="constellation" data-src="/assets/data/constellations.json" role="group" aria-label="Animation of two lunar constellations and their GDOP at the South Pole and the equator">Loading the interactive plot. It needs JavaScript.</div>

- **At the South Pole**, the ELFO satellites linger overhead. Always 13 or 14 are in view, and the GDOP stays low and steady. With circular orbits, only five to seven are in view, and the GDOP repeatedly rises above 6.
- **At the equator**, the result reverses. The circular orbits keep the GDOP below 6 all day, while the ELFO satellites are mostly in the southern sky, so the GDOP is above 6 for almost a third of the day.

The difference is even clearer over all latitudes:

<div style="text-align: center;">
<img src = "/images/lupnt/coverage.svg" alt="Percentage of time with four or more satellites in view by latitude, for 16 satellites. South-favoring ELFOs give full coverage from the South Pole to the equator, then drop to zero in the north. Circular orbits give at least 90 percent at every latitude." style="width:100%; max-width:760px;">
</div>

This is why early lunar systems favor ELFOs for the South Pole, while a global service needs a different mix of orbits. The example uses simplified two-body orbits and a 5° elevation mask. My [constellation design](/research/constellation/) work also covers orbit accuracy, transmit power, satellite failures, and fuel.

This code builds the ELFO constellation, computes the GDOP at the South Pole, and opens an interactive 3D plot:

```python
import numpy as np
import plotly.graph_objects as go
import pylupnt as pnt

t0 = pnt.gregorian_to_time(2027, 1, 1, 0, 0, 0)
a = 9751e3  # [m] 24-hour orbit
t = t0 + np.arange(0, pnt.get_orbital_period(a, pnt.GM_MOON), 300.0)
dyn = pnt.CartesianTwoBodyDynamics(pnt.GM_MOON)

inc = 55.0 * pnt.RAD  # use 39.2 deg for the circular constellation
ecc = np.sqrt(max(0.0, 1 - 5 / 3 * np.cos(inc) ** 2))  # frozen-orbit condition
n_sat, n_plane = 16, 4
per_plane = n_sat // n_plane

orbits = []
for p in range(n_plane):
    for s in range(per_plane):
        M = 2 * np.pi * (s / per_plane + p / n_sat)
        coe = np.array([a, ecc, inc, 2 * np.pi * p / n_plane, np.pi / 2, M])
        rv0 = pnt.convert_frame(t0, pnt.classical_to_cart(coe, pnt.GM_MOON),
                                pnt.MOON_OP, pnt.MOON_CI)
        orbits.append(dyn.propagate(rv0, t))

# Line of sight from the South Pole, in the Moon-fixed frame
up = np.array([0.0, 0.0, -1.0])
sats = np.array([pnt.convert_frame(t, rv, pnt.MOON_CI, pnt.MOON_PA)[:, :3] for rv in orbits])
los = sats - pnt.R_MOON * up
los /= np.linalg.norm(los, axis=-1, keepdims=True)
visible = los @ up > np.sin(5.0 * pnt.RAD)

gdop = np.full(len(t), np.nan)
for k in range(len(t)):
    if visible[:, k].sum() >= 4:
        H = np.column_stack([los[visible[:, k], k], np.ones(visible[:, k].sum())])
        gdop[k] = np.sqrt(np.trace(np.linalg.inv(H.T @ H)))
print(f"In view: {visible.sum(axis=0).min()} to {visible.sum(axis=0).max()}")
print(f"GDOP: {np.nanmin(gdop):.1f} to {np.nanmax(gdop):.1f}")

# Interactive 3D plot
fig = go.Figure()
pnt.plot.plot_body(fig, pnt.MOON)
pnt.plot.plot_orbits(fig, np.array(orbits)[:, :, :3], t=0)
fig.show()
```

Full notebook: [Constellation design](https://github.com/Stanford-NavLab/LuPNT/blob/main/python/examples/ex12_constellation_design.ipynb)

## Related Publications

[C20] Vila*, G.C., Iiyama*, K., Gao, G., “[LuPNT: An Open-Source Simulator for Lunar Communications, Positioning, Navigation, and Timing](https://drive.google.com/file/d/1t4BDd2MEI5CnjsShM9xezC0Y28_xfL63/view)”, 2025 IEEE Aerospace Conference, 2025

[C16] Iiyama*, K., Vila*, G.C., Gao, G., “[LuPNT: Open-Source Simulator for Lunar Positioning, Navigation, and Timing](https://drive.google.com/file/d/1mdIEUHOrfckKYSbwEAUoubVuhX13GNV_/view)”, Proceedings of the Institute of Navigation GNSS+ conference (ION GNSS+ 2023), 2023

If you use LuPNT in your work, please cite [C16].

<script src="/assets/js/pnt-demos.js" defer></script>
