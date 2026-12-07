---
status: active
owner: Sam
due: 2027-03-01
tags:
  - project
---

A small station on the roof that reports wind, rain, and temperature
every five minutes. See the [[Log parser]] for how readings are read.

## Tasks

- [x] Mount the mast on the roof
- [x] Wire the rain gauge
- [ ] Calibrate the wind sensor
- [ ] Send readings to the server every **5 minutes**
    - [ ] Retry when the network is down
    - [ ] Keep the last 24 hours on the device

## Sensors

| Sensor      | Range          | Step   | Status    |
|-------------|----------------|--------|-----------|
| Temperature | -40 to 60 °C   | 0.1 °C | ok        |
| Humidity    | 0 to 100 %     | 1 %    | ok        |
| Wind speed  | 0 to 60 m/s    | 0.5    | to check  |
| Rain        | 0 to 200 mm/h  | 0.2 mm | ok        |

> [!note]
> The wind sensor reads ==about 10 % too high== below 2 m/s.

> [!warning] Before winter
> Check the heater of the rain gauge, or it freezes and stops counting.

> [!success] Done
> The mast is up and the station sends data.

> [!example]- Sample reading
> `{"t": 4.2, "rh": 81, "wind": 3.5}`

The old plan used a ~~solar panel~~ cable from the attic.[^1]

[^1]: The panel gave too little power in December.
