# Update request

What the poller sends to Mariner. You need this only to write your own receiver or to debug one. See [Cycles and intervals](../learn#cycles) for when it is sent.

## Request

An HTTP `POST` to the config's [`endpoint`](./config#endpoint), with these headers:

| Header | Value |
|---|---|
| `content-type` | `application/json` |
| `x-mariner-token` | The config's [`token`](./config#token) |

The body holds each target's values, by id and then by name:

```json
{
  "web": {
    "up": { "value": true },
    "cpu": { "value": 42, "unit": "%" },
    "ram": { "value": 75, "unit": "%" }
  },
  "db": {
    "up": { "value": false }
  }
}
```

A `value` is a number, a string or a boolean. `unit` is optional.

## Reply

Any 2xx status with a JSON body that lists the ids that could not be applied:

```json
{ "rejected": [{ "id": "db", "reason": "unknown id" }] }
```

Send an empty list when everything was applied. Any other status counts as a refusal, and the poller [prints it](./messages#sending) with the body.

The shapes are defined in [`src/protocol.ts`](https://github.com/IORoot/mariner-poller/blob/main/src/protocol.ts), a copy of Mariner's own contract.
