// Vice Living - the people who work at your businesses (v1.23): hired by name, each with a job, a skill and a wage.
// Kept in businesses.ini: staff.<place id>=role:skill:paydays:unpaid:name;...  The sums are businesses.cpp's.
#pragma once
#include <cstdint>
#include <string>
#include <vector>
namespace util { struct Ini; }

namespace staff {
enum Role { Counter = 0, Stock = 1, Guard = 2, kRoles = 3 };
struct Worker {
    std::string name;
    int role = Counter, skill = 1;  // 1 to 5
    int days = 0;    // paydays worked since the last step up
    int unpaid = 0;  // paydays in a row without their wage
};
constexpr int kTopSkill = 5, kLearn = 6;  // a step up every kLearn paydays

bool woman(const std::string& name);         // by the first name: who stands there when you come by (crew.cpp)
const char* roleName(int role);              // "Counter", "Stockroom", "Security"
std::string what(const Worker& w);           // what they do for the place, in a few words
int places(int level);                       // how many a place of that level has work for
std::vector<Worker> at(const util::Ini& ini, const std::string& id);
void set(util::Ini& ini, const std::string& id, const std::vector<Worker>& w);
int64_t wage(const Worker& w, int64_t base);  // a day; base: the place's own daily income
int64_t wages(const std::vector<Worker>& w, int64_t base);
int takingsPercent(const std::vector<Worker>& w);  // what the counter adds
int savedPercent(const std::vector<Worker>& w);    // running costs the stockroom saves
int extraDays(const std::vector<Worker>& w);       // paydays longer that a restock lasts
int guardPercent(const std::vector<Worker>& w);    // chance that trouble is stopped
// Who is looking for work there today: the same people all day, others tomorrow. Nobody who works there already.
std::vector<Worker> applicants(const std::string& id, int date, const std::vector<Worker>& hired);
}  // namespace staff
