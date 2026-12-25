# Cyclic Events

Recurring events that happen on a regular schedule throughout the game.

## Seasonal Events

The changing of the seasons. Each season has a special event:

| Season | Event | Description |
|--------|-------|-------------|
| Spring | Easter Bunny Visit | Egg hunt minigame |
| Midsummer | Bonfire | When the witches dance |
| Autumn | Harvest Festival | Celebration of the harvest |
| Midwinter | Solstice Festival | Winter celebration |

## The Travelling Salesman

**Character**: Mr Bernards

Mr Bernards visits the village periodically with his travelling shop.

**Benefits**:
- Stocks goods that are otherwise hard to come by in the village
- Gives you an extra good price for your wares

**Built** (a stand-in picture until he is drawn):
- Here two game days in every five (`utils/mrBernardsVisits.ts`)
- Eight goods a visit, from things no other shop sells (`data/mrBernardsStock.ts`)
- Pays half as much again as the shops, but never as much as a shop asks for the same thing
- Still to come: the bear and his rotten truffles

## The Book Club

**Host**: The Old Woman

The Old Woman hosts a book club every season, when some very bookish people drop by.

**Opportunities**:
- You can befriend the book club visitors
- Have them come live in the village

**Implementation Notes**:
- Define book club member characters
- Define friendship requirements to recruit them
- Define what happens when they move to the village
