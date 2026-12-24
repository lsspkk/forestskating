#!/usr/bin/env bash
# Copies the shared game files from the computer version to the phone version.
cd "$(dirname "$0")" && cp forestskating/js/*.js forestskating-phone/js/ && cp forestskating/style.css forestskating-phone/ && mkdir -p forestskating-phone/audio && cp forestskating/audio/* forestskating-phone/audio/
