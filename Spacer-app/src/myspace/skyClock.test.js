import { test } from "node:test"
import assert from "node:assert/strict"
import { skyAt } from "./skyClock.js"

const at = (hours, minutes = 0) => skyAt(new Date(2026, 11, 2, hours, minutes))

test("noon is the sun at its brightest", () => {
    const sky = at(12)
    assert.equal(sky.sunShare, 1)
    assert.equal(sky.sunStrength, 1)
    assert.equal(sky.moonStrength, 0)
    assert.equal(sky.label, "The midday sun, at its brightest")
})

test("midnight is the moon at its brightest", () => {
    const sky = at(0)
    assert.equal(sky.sunShare, 0)
    assert.equal(sky.moonStrength, 1)
    assert.equal(sky.sunStrength, 0)
    assert.equal(sky.label, "A full moon, at its brightest")
})

test("the sun fades through the afternoon", () => {
    const strengths = [12, 13, 14, 15, 16, 17].map((h) => at(h).sunStrength)
    for (let i = 1; i < strengths.length; i++) assert.ok(strengths[i] < strengths[i - 1], `${12 + i}:00 is dimmer`)
})

test("the moon grows through the evening to midnight", () => {
    const strengths = [19, 20, 21, 22, 23].map((h) => at(h).moonStrength)
    for (let i = 1; i < strengths.length; i++) assert.ok(strengths[i] > strengths[i - 1], `${19 + i}:00 is brighter`)
})

test("around 6 pm the sun hands over to the moon", () => {
    assert.ok(at(16).sunShare === 1, "4 pm is all sun")
    assert.equal(at(18).sunShare, 0.5)
    assert.equal(at(18).sunStrength, 0)
    assert.ok(at(20).sunShare === 0, "8 pm is all moon")
    assert.equal(at(17, 30).label, "The setting sun")
    assert.equal(at(18, 30).label, "A thin crescent moon, rising")
})

test("around 6 am the moon hands back to the sun", () => {
    assert.ok(at(4).sunShare === 0, "4 am is all moon")
    assert.equal(at(6).sunShare, 0.5)
    assert.ok(at(8).sunShare === 1, "8 am is all sun")
    assert.equal(at(5, 30).label, "A fading crescent moon")
    assert.equal(at(6, 30).label, "The rising sun")
})

test("morning and afternoon mirror each other around noon", () => {
    assert.equal(at(9).sunStrength, at(15).sunStrength)
    assert.equal(at(3).moonStrength, at(21).moonStrength)
})
