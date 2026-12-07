---
tags:
  - project
  - code
---

Reads the station logs and turns each line into a reading. Lines look
like `2026-12-07T09:30:00Z wind=3.5 rain=0.2`.

## Go

```go
// Parse reads one log line into a Reading.
func Parse(line string) (Reading, error) {
	ts, rest, ok := strings.Cut(line, " ")
	if !ok {
		return Reading{}, errNoFields
	}
	at, err := time.Parse(time.RFC3339, ts)
	if err != nil {
		return Reading{}, err
	}
	return Reading{at, fields(rest)}, nil
}
```

## Python

```python
def daily_rain(readings):
    """Sum the rain of each day, in mm."""
    days = {}
    for r in readings:
        day = r.at.date()
        days[day] = days.get(day, 0.0) + r.fields.get("rain", 0.0)
    return days
```

## Shell

```sh
# Count lines with wind over 10 m/s.
grep -E 'wind=([1-9][0-9])' station.log | wc -l
```

## Config

```json
{
  "interval": 300,
  "sensors": ["temp", "rh", "wind", "rain"],
  "retry": true
}
```

Back to [[Weather station]].
