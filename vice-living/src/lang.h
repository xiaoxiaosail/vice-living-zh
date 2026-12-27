// Vice Living in your language (v1.23): what it shows is written in English and translated as it's shown (lang.cpp).
#pragma once
#include <cstdint>
#include <string>
#include <vector>
namespace lang {
std::string show(const std::string& english);  // in the chosen language, or as it is
void text(const char* english, float x, float y, float size, uint32_t rgba, int align);  // drawText, in the chosen language
std::string next();                            // Real Estate's Language row: automatic, English, then each language there's a file for
std::string row();                             // what that row says: "Automatic (Português)"
std::string code();                            // "pt-BR"; empty for English
void begin();                                  // reads the choice and its file, once
std::string lab(const std::string& sub, const std::string& arg);
}  // namespace lang
