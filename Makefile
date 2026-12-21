.PHONY: unpacked store-shots pack pack-firefox deploy fetch update check-gems check-api release screenshot clean version test lint

# Where `make deploy` copies the zip (override: make deploy DEPLOY_DIR=/some/dir)
DEPLOY_DIR ?= $(HOME)/Downloads

# Build distributable zip (Chrome)
pack:
	python3 scripts/pack.py

# Pack and copy to DEPLOY_DIR for quick local testing
deploy: pack
	cp gemcheck.zip "$(DEPLOY_DIR)/"
	@echo "Copied to $(DEPLOY_DIR)"

# Build distributable zip (Firefox)
pack-firefox:
	python3 scripts/pack.py --firefox

# Show what would change in the gem tables (RePoE download + poe.ninja cross-check), write nothing
fetch:
	python3 scripts/update_gems.py --dry-run --ninja

# Download RePoE, rewrite data/gem_colors*.json and the gem tables in src/data.js
update:
	python3 scripts/update_gems.py --ninja

# Exit non-zero if src/data.js is out of date with RePoE (used by CI)
check-gems:
	python3 scripts/update_gems.py --check

# Hit every poe.ninja endpoint the extension uses (current league auto-detected)
check-api:
	python3 scripts/check_api.py

# Unit tests and lint (needs `npm ci` once)
test:
	npm test

lint:
	npm run lint

# Full release workflow: update gem data → pack
release: update pack

# Print current extension version from manifest
version:
	python3 -c "import json; print(json.load(open('manifest.json'))['version'])"

# Generate assets/screenshot_store.png from newest screenshot in project root
# Optional: pass source explicitly with  make screenshot SRC=myfile.png
screenshot:
	python3 scripts/gen_screenshot.py $(SRC)

clean:
	rm -f gemcheck.zip gemcheck_firefox.zip

# Unpacked build for chrome://extensions → Load unpacked (.outputs/gemcheck)
unpacked:
	python3 scripts/unpacked.py

# Store screenshots (1280x800) from the local preview, into assets/store/
store-shots:
	python3 scripts/store_shots.py
