---
layout: default
title: Change Location Step
parent: Event Step Types
grand_parent: Events System
nav_order: 23
description: 'Move player to different location'
---

# Change Location Step

Sets the event's [location and background](../../locations/location-structure.md#visual-properties). Set `updatePlayerLocation: true` to move the player there too.

## Interface

```typescript
interface ChangeLocationStep {
  kind: 'location';
  condition?: string;
  location: string;
  onlyAtLocation?: string;
  updatePlayerLocation?: boolean;
}
```

## Properties

**`kind`** - Always `'location'`

**`location`** - Name of destination location.

**`condition`** _(optional)_ - Flag expression that must evaluate to true for the step to execute.

**`onlyAtLocation`** _(optional)_ - Run this step only if the player's current map location matches this name. For example, use `onlyAtLocation: 'Shen Henda City'` to switch to a training yard only when the player is in that city. An earlier change to the event setting alone does not affect this check. A mismatch skips both the setting change and any player movement.

**`updatePlayerLocation`** _(optional)_ - Whether to update the player's current location.

## Examples

### Temporary location change for duration of event

```typescript
{
  kind: 'location',
  location: 'Sect Grounds'
}
```

### Actual Location Change

```typescript
{
  kind: 'location',
  location: 'Mountain Peak',
  updatePlayerLocation: true
}
```

### Conditional Travel

```typescript
{
  kind: 'location',
  condition: 'has_travel_pass == 1',
  location: 'Forbidden Valley',
  updatePlayerLocation: true
}
```
