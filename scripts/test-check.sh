#!/bin/sh
cd "$(dirname "$0")/.." || exit 1
status=0

# Indexing yields Null for an absent prop, so an assertion of null would pass on a page that lost it.
if grep -rnE '\.(props|flash)\[' tests; then
    echo 'Read page data with prop(..), flash(..) or .get(..), which tell absent from null.'
    status=1
fi

for file in $(find resources/js/pages -name '*.tsx' ! -name '*.test.tsx'); do
    page=${file#resources/js/pages/}
    page=${page%.tsx}
    if ! grep -rqF "component(\"$page\")" tests; then
        echo "No test asserts component(\"$page\") for $file"
        status=1
    fi
done

exit "$status"
