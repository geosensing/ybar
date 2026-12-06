.PHONY: ci ci-docker
ci:
	./scripts/ci.sh

ci-docker:
	docker run --rm --init --shm-size=1g -v "$(CURDIR):/source:ro" node:24-bookworm sh -ec 'mkdir /check && cd /source && tar --exclude=node_modules --exclude=dist --exclude=.env --exclude=data --exclude=uploads --exclude=test-results --exclude=playwright-report -cf - scripts backend frontend ybar.sql | tar -xf - -C /check && /check/scripts/ci.sh'
