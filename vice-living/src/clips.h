// clips.h: one of the game's own animations, played on somebody (v1.23).
#pragma once
#include "kerosene.h"

namespace clips {
struct How {
    float speed = 1.f;       // 1: as it was made
    float from = 0.f;        // where it starts, 0..1
    float weight = 1.f;
    float in = 0.25f, out = 0.25f;  // seconds to blend in and out
    int ms = -1;             // how long; -1: once through
    uint64_t a = 0, b = 0, c = 0;   // the game's three sets of switches
};
extern bool two;  // you're in the middle of one with somebody (a hug, petting): no prompts, E does nothing
bool load(const char* dict, int ms = 3000);  // waits (jobs only); true: it's there
void drop(const char* dict);                 // no longer needed
void play(const Entity& e, const char* dict, const char* clip, const How& how = {});
bool playing(const Entity& e, const char* dict, const char* clip);
void stop(const Entity& e, const char* dict, const char* clip, float out = 0.25f);
std::string command(const std::string& line);  // tests: "homes clip ..."
}  // namespace clips
