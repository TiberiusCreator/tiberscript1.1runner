# Chip Studio: the Sound Studio and the Music Studio

Two microStudio plugins, one synth, sitting in the Sound and Music tabs
where the Music Power Up advert used to be. Nothing here calls out to
another product: everything renders in the browser and writes a `.wav`
straight into the project, so every language can play it with the sound
and music calls it already has.

```
chipsynth.js    the 8-bit chips (2A03, DPCM, VRC6, VRC7, FDS, MMC5, N163, S5B),
                the mixer, stereo and pan, the song renderer. No DOM
chip16.js       the 16-bit chips: the OPN FM core (YM2612, and the EPSM's
                YM2608), the SN76489, the SNES S-DSP, the PC Engine, the
                Game Boy, the Amiga; FM and sample instruments. No DOM
chipopll.js     the VRC7's OPLL, ported from emu2413 (MIT). No DOM
chipsamples.js  the built-in sample library: guitars, basses, a metal drum
                kit on General MIDI keys, orchestra. Made on demand. No DOM
chipfmlib.js    the FM patch library: 8 metal patches and FamiStudio's 185
                EPSM patches, by category. No DOM
chipcompose.js  the smart composer, the note tools, the sound recipes. No DOM
chipmetal.js    the metal composer: eight styles on eight systems, riffs,
                drums, twin leads, solos, and porting between systems. No DOM
chipfur.js      Furnace modules (.fur), in and out. No DOM
chipui.js       shared widgets, streaming playback, the envelope, FM and
                sample editors, saving, MIDI and FamiStudio import/export
chipsfx.js      the Sound Studio (Sound tab)
chiptracker.js  the Music Studio (Music tab): sequencer, piano roll, tracker
```

The load order matters and is fixed in `server/concatenator.coffee`, in
the order above from chipsynth to chipfur, then ui and the two studios.
The look lives in `static/css/chiptune.css`, and is microStudio's own: the
slate panels, the green action buttons, the sprite editor's tool buttons,
Source Sans Pro and Ubuntu Mono.

## The chips

A song can mix any of these, switched on in the Music Studio's Song panel
(8-bit and 16-bit together is fine: a "hybrid" song plays NES, Genesis and
SNES chips at once):

```
2A03      the Famicom's own: two pulses, the stepped triangle, noise, 1-bit DPCM
VRC6      two pulses with eight duty cycles, and a stepped sawtooth
VRC7      six FM voices (OPLL), fifteen built-in patches or a custom one
FDS       a 64-step wavetable with pitch modulation
MMC5      two more 2A03-style pulses
N163      up to eight 4-bit wavetable voices
S5B       three squares with a noise mixer (an AY-3-8910 relative)
EPSM      the YM2608 on a Famicom: six 4-operator FM voices, three squares,
          six rhythm drums (FamiStudio's EPSM expansion)
YM2612    the Genesis: six 4-operator FM voices, the sixth doubling as the DAC
SN76489   the Genesis/Master System PSG: three squares and noise
SNES      eight BRR sample voices with ADSR, gaussian interpolation and echo
PCE       six 32-step wavetable voices, the last two with noise
GB        two pulses, a wave channel and noise, hard-panned stereo
AMIGA     four sample voices (Paula), with its stereo width and filter
```

Each chip runs at its own clock and is resampled to the output, so each
has its own aliasing and filtering. The 16-bit chips and the Game Boy are
stereo; a song with none of them stays mono, exactly as before.

Measured against FamiStudio 4 (its own emulation, run from the command
line), the chips FamiStudio has are close: EPSM FM patches correlate 0.986
with it and their harmonics sit within 0.5 dB, VRC7 within 0.2 dB (it is a
port of the same emu2413 core), every channel's pitch is within 15 cents,
volume curves within 3.5 dB, and the balance between chips within 2 dB.
`tests/chiptune/famistudio.js` keeps those numbers honest.

## Instruments

Every instrument has FamiStudio's envelopes: a list of values with a loop
point and a release point. Which ones it has depends on its type:

```
2A03, VRC6, MMC5   volume, arpeggio, pitch, duty
VRC7               volume, arpeggio, pitch, FM patch (two operators)
FDS                volume, arpeggio, pitch, wave (64 x 6 bits), modulation table
N163               volume, arpeggio, pitch, wave (4 to 128 x 4 bits)
S5B                volume, arpeggio, pitch, noise mixer, noise frequency
DPCM               a sample per key, with pitch and loop
FM (OPN)           four operators, eight algorithms, feedback, LFO, SSG-EG, pan
Sample             one sample, or a kit (a sample per key); on the SNES also
                   its ADSR, echo, noise and pitch modulation
Wave               a 32-step wave for the PC Engine and the Game Boy
```

The FM editor has the patch library (search it, or pick by category),
Mutate, Brighter, Darker, copy and paste, a drawing of the algorithm, and
each operator's envelope drawn from the real envelope generator. The
sample editor has the built-in library and kits, imports any audio file,
sets the root note and loop, and has a guitar maker (chord, drive, mids,
sustain, palm mute).

## Note effects

Every effect FamiStudio's notes carry that a chip here can play: volume,
volume slide, pitch slide to a target note, fine pitch, vibrato speed and
depth, arpeggio chords, duty override, note delay, cut delay, speed, pan,
and no-attack (legato). Songs can also have a groove (frames per row
taking turns, which is how swing works) and a loop point. The Mixer panel
sets each channel's volume and pan.

## Composing

The Compose panel has two composers. The chiptune one writes a song in a
mood, meter and length for the chips of your choice. The metal one writes
thrash, speed, heavy, doom, death, djent, symphonic or boss-fight metal
for NES, EPSM, Genesis, SNES, PC Engine, Game Boy, Amiga or all at once:
riffs with palm mutes and gallops, blast beats and double kick, a bass
locked to the kick, twin harmony leads and solos, in a proper song form.
Each part (riffs, drums, bass, lead, form) rerolls on its own. File >
Metal examples has nine to start from, and File > Port this song moves any
song to another system. The Tools panel has the riff tools (power chords,
palm mute, gallop, tremolo, bend in, dive bomb) and metal drum beats.

## Playing

Playback streams: the song is rendered a tenth of a second at a time and
scheduled just ahead of the speakers, so Play is instant for a five
minute song, the playhead and the per-channel meters follow the real
sound, and edits made while it plays are heard a moment later. Saving
renders the same slices into one buffer, so what you hear is what gets
saved.

Playback belongs to the tab it started in. Switching tabs, leaving the
project, opening another one, or pressing Run stops both studios and the
asset list's previews (`app.stopStudioAudio()`, which calls
`window.ChipStudioStopAll()`; every studio registers itself with
`ChipAudio.register`).

## Undo

Every undo step remembers the file the song or sound belongs to (its name
and the name it was opened as), not only its notes. Undoing past an Open
brings back the earlier song together with its name, so Save can never
write one song's notes over another song's file. Opening two files quickly
one after the other opens the last one clicked, whichever loads first.

## Files

Saving writes two files:

```
sounds/<name>.wav              or  music/<name>.wav
assets/chip_sfx_<name>.json    or  assets/chip_song_<name>.json
```

The `.wav` is what the game plays. The `.json` is the editable source:
selecting that sound or song in the asset list reopens it in its studio,
and Save then updates it in place instead of making `name2`. Anything the
studios did not write has no source file and is left alone.

The Music Studio also imports and exports:

```
MIDI (.mid)
FamiStudio text     every chip FamiStudio has, EPSM included, with instruments,
                    envelopes, arpeggios, DPCM samples and mappings, patterns,
                    instances and effects (FamiStudio: File > Export >
                    FamiStudio Text, and File > Import to bring one back)
Furnace (.fur)      every chip above, as the Furnace chip it is: instruments
                    and their macros, FM and OPLL patches, wavetables, samples,
                    kits and DPCM, patterns, effects, grooves, the loop point,
                    SNES echo. Written as format version 228 (Furnace 0.6.8,
                    compressed as Furnace saves it); read from any version,
                    compressed or not, first sub-song
```

A Furnace import says what it had to leave out: chips the Chip Studio
does not have, effects it has no equivalent for, pitch macros, ADSR and
LFO macros. The format comes from Furnace's own documents
(`papers/format.md`, `papers/newIns.md`, `papers/oldflags.md`); every
file written is walked against them by the tests.

## Tests

`tests/chiptune/` runs in node, no browser needed:

```
node tests/chiptune/smoke.js       every chip and every effect renders; streaming equals one-shot
node tests/chiptune/compose.js     the composer's rules across every mood, meter, chip and length; every tool; every sound recipe
node tests/chiptune/io.js          FamiStudio text and MIDI, out and back in
node tests/chiptune/famistudio.js  pitch, volume, balance, EPSM and VRC7 against FamiStudio's own renders
node tests/chiptune/chip16.js      the 16-bit chips, the FM core, BRR, the SNES envelope and echo, stereo, porting
node tests/chiptune/metal.js       the metal composer: every style on every system
node tests/chiptune/furnace.js     Furnace modules: the byte layout, round trips, every piece
```

## The advert

It is switched off, not deleted. `SHOW_MUSIC_POWER_UP` in
`static/js/sound/soundeditor.coffee` and
`static/js/music/musiceditor.coffee` is `false`; set either to `true` and
that tab goes back to exactly what it was.
