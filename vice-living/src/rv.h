// The motorhome (v1.23): a Journey you own is a home as well. Its rooms are one of the game's two small campers (int_trl_1: 2.7 m by
// 12 m, a bed and two benches) nobody has bought; its door is on the side of the Journey, wherever that's parked.
#pragma once
#include "core.h"
#include <string>

namespace garage {
struct RvCar {
    int index = -1;         // its place in My Garage
    uint64_t key = 0;
    std::string name, in;   // in: kept in this garage
    bool placed = false, wrecked = false;
    Vehicle v{};            // when it's in the world
    Vector3 at{};
    float heading = 0.f;
};
uint64_t rvKey();
bool rvCar(RvCar* out);  // the Journey that is your home now: one that can be gone into, of several the one you're at or were in last
}  // namespace garage
namespace homes {
bool inRv();  // you're in the motorhome's rooms now
bool rvRooms();  // there are rooms for one (both campers can be yours already)
}
