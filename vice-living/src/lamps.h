// lamps.cpp: lamps at home, on and off and in another color (v1.23)
#pragma once
#include "kerosene.h"
#include <algorithm>
#include <string>
#include <vector>

namespace lamps {
// A lamp's state: 0 as it came, bit 0: off, the rest: its color's number (0: its own)
bool isOff(int state);
int nextColor(int state);
const char* colorName(int state);
void put(const Entity& e, int state);  // shows it (again and again: the game makes a light anew when you come back to it)
void color(const Entity& e, int r, int g, int b);
void power(const Entity& e, float p);
int kept(const std::string& home, uint64_t key, const Vector3& at);  // the house's own lamp there
void keep(const std::string& home, uint64_t key, const Vector3& at, int state);
bool anyKept(const std::string& home);
}  // namespace lamps
