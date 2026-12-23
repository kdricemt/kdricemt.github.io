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

## Example 3: How Many Satellites Can a Lunar User See?
A user needs at least four satellites in view to solve for position and time. This code places 12 satellites in frozen orbits and counts how many are visible from the South Pole:

```python
import numpy as np
import pylupnt as pnt

t0 = pnt.gregorian_to_time(2027, 1, 1, 0, 0, 0)
t = t0 + np.arange(0, 27.3 * pnt.SECS_DAY, 1800.0)
dyn = pnt.CartesianTwoBodyDynamics(pnt.GM_MOON)

inc = 55.0 * pnt.RAD
ecc = np.sqrt(1 - 5 / 3 * np.cos(inc) ** 2)  # frozen-orbit condition
n_sat, n_plane = 12, 3
per_plane = n_sat // n_plane

positions = []
for p in range(n_plane):
    for s in range(per_plane):
        M = 2 * np.pi * (s / per_plane + p / n_sat)
        coe = np.array([9751e3, ecc, inc, 2 * np.pi * p / n_plane, np.pi / 2, M])
        rv0 = pnt.convert_frame(t0, pnt.classical_to_cart(coe, pnt.GM_MOON),
                                pnt.MOON_OP, pnt.MOON_CI)
        rv = dyn.propagate(rv0, t)
        positions.append(pnt.convert_frame(t, rv, pnt.MOON_CI, pnt.MOON_PA)[:, :3])

up = np.array([0.0, 0.0, -1.0])  # local vertical at the South Pole
los = np.array(positions) - pnt.R_MOON * up
elevation = np.degrees(np.arcsin(los @ up / np.linalg.norm(los, axis=-1)))
visible = (elevation > 5.0).sum(axis=0)
print(f"Satellites in view: {visible.min()} to {visible.max()}")
```

Repeating this for users at every latitude shows how the constellation shapes the service area:

<div style="text-align: center;">
<img src = "/images/lupnt/coverage.svg" alt="Percentage of time with four or more satellites in view by latitude. Twelve satellites favoring the south give full coverage from the South Pole to near the equator and none in the far north. Sixteen satellites split between south and north give at least 88 percent everywhere." style="width:100%; max-width:760px;">
</div>

Twelve satellites that dwell over the south cover the whole southern hemisphere, but not the north. Splitting 16 satellites between south and north covers most of the Moon most of the time. This example uses simplified two-body orbits and checks only visibility. My [constellation design](/research/constellation/) work also covers satellite geometry, orbit accuracy, transmit power, and fuel.

Full notebook: [Constellation design](https://github.com/Stanford-NavLab/LuPNT/blob/main/python/examples/ex12_constellation_design.ipynb)

## Related Publications

[C20] Vila*, G.C., Iiyama*, K., Gao, G., “[LuPNT: An Open-Source Simulator for Lunar Communications, Positioning, Navigation, and Timing](https://drive.google.com/file/d/1t4BDd2MEI5CnjsShM9xezC0Y28_xfL63/view)”, 2025 IEEE Aerospace Conference, 2025

[C16] Iiyama*, K., Vila*, G.C., Gao, G., “[LuPNT: Open-Source Simulator for Lunar Positioning, Navigation, and Timing](https://drive.google.com/file/d/1mdIEUHOrfckKYSbwEAUoubVuhX13GNV_/view)”, Proceedings of the Institute of Navigation GNSS+ conference (ION GNSS+ 2023), 2023

If you use LuPNT in your work, please cite [C16].
