<template>
    <div v-if="hasMessages">
        <tree-menu
            v-if="Object.keys(availableMessagePresets).length > 0"
            :nodes="availableMessagePresets"
            :label="'Presets'"
            :clean-name="'Presets'"
            :level="0"
        >
        </tree-menu>
        <ul>
            <li v-collapse-toggle="'messages'">
                <a class="section">
                    Plot Individual Field
                    <i class="expand--closed fa-solid fa-caret-right"></i>
                    <i class="expand--open fa-solid fa-caret-down"></i
                ></a>
            </li>
        </ul>

        <!-- open from the start -->
        <Collapse name="messages" visible>
            <ul>
                <li class="input-li">
                    <label for="filterbox" class="visually-hidden"
                        >Filter message types</label
                    >
                    <input
                        id="filterbox"
                        v-model="filter"
                        placeholder=" Type here to filter..."
                    />
                </li>
            </ul>
            <template
                v-for="key of Object.keys(messageTypesFiltered).sort()"
                :key="key"
            >
                <ul>
                    <li class="type">
                        <div
                            v-collapse-toggle="'type' + key"
                            :title="
                                messageDocs[key.split('[')[0]]
                                    ? messageDocs[key.split('[')[0]].doc
                                    : ''
                            "
                        >
                            <a class="section"
                                >{{ key }}
                                <span v-if="messageTypes[key].isArray">{{
                                    "[...]"
                                }}</span>
                                <i
                                    class="expand expand--closed fa-solid fa-caret-right"
                                ></i>
                                <i
                                    class="expand expand--open fa-solid fa-caret-down"
                                ></i>
                                <span class="description">
                                    {{
                                        messageDocs[key.split("[")[0]]
                                            ? messageDocs[key.split("[")[0]].doc
                                            : ""
                                    }}
                                </span>
                            </a>
                        </div>
                    </li>
                </ul>
                <Collapse
                    :name="'type' + key"
                    :visible="filter !== ''"
                    :sync-key="filter"
                >
                    <template
                        v-for="item in messageTypes[key].complexFields"
                        :key="key + '.' + item.name"
                    >
                        <li
                            v-if="
                                isPlottable(key, item.name) &&
                                item.name
                                    .toLowerCase()
                                    .includes(filter.toLowerCase())
                            "
                            class="field"
                            :title="fieldDoc(key, item.name)"
                            @click="toggle(key, item.name)"
                        >
                            <a>
                                {{ item.name }}
                                <span
                                    v-if="
                                        item.units !== '?' && item.units !== ''
                                    "
                                >
                                    ({{ item.units }})</span
                                >
                            </a>
                            <span class="description">
                                {{ fieldDoc(key, item.name) }}
                            </span>

                            <!-- clicking anywhere on the item (also this icon) toggles the plot -->
                            <a v-if="isPlotted(key, item.name)">
                                <i
                                    class="remove-icon fa-solid fa-trash"
                                    title="Remove data"
                                ></i>
                            </a>
                        </li>
                    </template>
                </Collapse>
            </template>
        </Collapse>
    </div>
</template>
<script>
import { store } from "@/shared/stores/index.js";
import TreeMenu from "./TreeMenu.vue";
import Collapse from "@/shared/ui/Collapse.vue";
import { XMLParser } from "fast-xml-parser";
import mavgraphs from "@/assets/xml/mavgraphs.xml?raw";
import mavgraphs2 from "@/assets/xml/mavgraphs2.xml?raw";
import ekfGraphs from "@/assets/xml/ekfGraphs.xml?raw";
import ekf3Graphs from "@/assets/xml/ekf3Graphs.xml?raw";
import extraGraphs from "@/assets/xml/extraGraphs.xml?raw";
import planeDocs from "@/assets/logmetadata/plane.xml?raw";
import copterDocs from "@/assets/logmetadata/copter.xml?raw";
import trackerDocs from "@/assets/logmetadata/tracker.xml?raw";
import roverDocs from "@/assets/logmetadata/rover.xml?raw";
import subDocs from "@/assets/logmetadata/sub.xml?raw";

// attributes (graph and field names) come back as "@_name"
const xmlParser = new XMLParser({ ignoreAttributes: false });

// "MSG.field:2" goes on the second axis, ":3" on the third
function presetFields(expression) {
    return expression.split(" ").map((exp) => {
        const axis = /:(\d)$/.exec(exp);
        return axis
            ? [exp.slice(0, axis.index), Number(axis[1]) - 1]
            : [exp, 0];
    });
}

// presets keyed "Folder/Sub/Name" as nested objects, for the tree menu
function presetTree(presets) {
    const tree = {};
    for (const [key, value] of Object.entries(presets)) {
        let current = tree;
        const fields = key.trim().split("/");
        const lastField = fields.pop();
        for (const field of fields) {
            if (!(field in current)) {
                console.log("overwriting " + field);
                current[field] = {};
            }
            current = current[field];
        }
        current[lastField] = value;
    }
    return tree;
}

export default {
    name: "MessageMenu",
    components: { TreeMenu, Collapse },
    data() {
        return {
            filter: "",
            checkboxes: {},
            state: store,
            messages: {},
            messageTypes: [],
            hiddenTypes: [
                "MISSION_CURRENT",
                "SYSTEM_TIME",
                "HEARTBEAT",
                "STATUSTEXT",
                "COMMAND_ACK",
                "PARAM_VALUE",
                "AUTOPILOT_VERSION",
                "TIMESYNC",
                "MISSION_COUNT",
                "MISSION_ITEM_INT",
                "MISSION_ITEM",
                "MISSION_ITEM_REACHED",
                "MISSION_ACK",
                "HOME_POSITION",
                "STRT",
                "FMT",
                "PARM",
                "MSG",
                "FMTU",
                "UNIT",
                "MULT",
            ],
            // Preset fields are positional arrays (https://github.com/igoutta/UAVLogViewer/issues/4)
            messagePresets: {},
            userPresets: {},
            messageDocs: {},
        };
    },
    computed: {
        hasMessages() {
            return Object.keys(this.messageTypes).length > 0;
        },
        messageTypesFiltered() {
            const filtered = {};
            // the matching types' panels open while a filter is typed (Collapse :visible)
            const filter = this.filter.toLowerCase();
            for (const key of Object.keys(this.messageTypes)) {
                const matches =
                    filter === "" ||
                    this.messageTypes[key].expressions.some((field) =>
                        field.toLowerCase().includes(filter),
                    );
                if (!this.hiddenTypes.includes(key) && matches) {
                    filtered[key] = this.messageTypes[key];
                }
            }
            return filtered;
        },
        availableMessagePresets() {
            const dict = {};
            // built-in presets only when the log has all of their fields
            for (const [key, value] of Object.entries(this.messagePresets)) {
                const fields = value.filter((field) => field[0] !== "");
                if (!this.addPresetFields(dict, key, fields)) {
                    delete dict[key];
                }
            }
            // user presets keep the fields before the first one the log doesn't have
            for (const [key, value] of Object.entries(this.userPresets)) {
                this.addPresetFields(dict, key, value);
            }
            return presetTree(dict);
        },
    },
    created() {
        this.$eventHub.$on("messageTypes", this.handleMessageTypes);
        this.$eventHub.$on("presetsChanged", this.loadLocalPresets);
        this.messagePresets = this.loadXmlPresets();
        this.messageDocs = this.loadXmlDocs();
        this.loadLocalPresets();
    },
    beforeUnmount() {
        this.$eventHub.$off("messageTypes", this.handleMessageTypes);
        this.$eventHub.$off("presetsChanged", this.loadLocalPresets);
    },
    methods: {
        // adds the fields (each with a color index) to dict[key] up to the first one
        // the log doesn't have; false if there was such a field. A field's nickname is its label
        // (XML presets) or its fifth value (saved presets)
        addPresetFields(dict, key, fields) {
            let color = 0;
            for (const field of fields) {
                if (!this.isAvailable(field)) {
                    return false;
                }
                dict[key] ??= { messages: [] };
                const message = [...field, color++];
                const label =
                    field.label ??
                    (typeof field[4] === "string" ? field[4] : undefined);
                if (label) {
                    message.label = label;
                }
                dict[key].messages.push(message);
            }
            return true;
        },
        loadXmlPresets() {
            const graphs = {};
            const files = [
                mavgraphs,
                mavgraphs2,
                ekfGraphs,
                ekf3Graphs,
                extraGraphs,
            ];
            for (const contents of files) {
                const result = xmlParser.parse(contents);
                // a file with one graph parses to that graph, not a list
                for (const graph of [result.graphs.graph].flat()) {
                    const name = graph["@_name"];
                    const expressions = Array.isArray(graph.expression)
                        ? graph.expression
                        : [graph.expression];
                    // labels="Airspeed|Wh/km|Watts": nicknames for the fields, in order
                    const labels = graph["@_labels"]?.split("|") ?? [];
                    // graphs with several expressions share a name: pad it so each keeps its own key
                    expressions.forEach((expression, i) => {
                        const fields = presetFields(expression).filter(
                            (field) => field[0] !== "",
                        );
                        fields.forEach((field, k) => {
                            if (labels[k]) {
                                field.label = labels[k];
                            }
                        });
                        graphs[name + " ".repeat(i)] = fields;
                    });
                }
            }
            return graphs;
        },
        loadLocalPresets() {
            const saved = globalThis.localStorage.getItem("savedFields");
            if (saved !== null) {
                this.userPresets = JSON.parse(saved);
                for (const preset in this.userPresets) {
                    for (const message in this.userPresets[preset]) {
                        // Field 3 means it is a user preset and can be deleted
                        this.userPresets[preset][message][3] = 1;
                    }
                }
            }
        },
        loadXmlDocs() {
            const logDocs = {};
            const files = [
                planeDocs,
                copterDocs,
                trackerDocs,
                roverDocs,
                subDocs,
            ];
            for (const contents of files) {
                const result = xmlParser.parse(contents);
                const igraphs = result.loggermessagefile;
                for (const graph of igraphs.logformat) {
                    logDocs[graph["@_name"]] = { doc: graph.description };
                    if (!Array.isArray(graph.fields.field)) {
                        continue;
                    }
                    for (const field of graph.fields.field) {
                        logDocs[graph["@_name"]][field["@_name"]] =
                            field.description;
                    }
                }
            }
            return logDocs;
        },
        handleMessageTypes(messageTypes) {
            if (this.$route.query.plots) {
                this.state.plotOn = true;
            }
            const newMessages = {};
            // populate list of message types
            for (const messageType of Object.keys(messageTypes)) {
                if (messageTypes[messageType].instances !== undefined) {
                    continue;
                }
                this.checkboxes[messageType] =
                    messageTypes[messageType].expressions.expressions;
                newMessages[messageType] = messageTypes[messageType];
            }
            // populate checkbox status
            for (const messageType of Object.keys(messageTypes)) {
                if (messageTypes[messageType].instances !== undefined) {
                    continue;
                }
                this.checkboxes[messageType] = { expressions: {} };
                // for (let field of this.getMessageNumericField(this.state.messages[messageType][0])) {
                for (const field of messageTypes[messageType].expressions) {
                    if (this.state.plotOn) {
                        this.checkboxes[messageType].expressions[field] =
                            this.$route.query?.plots?.indexOf(
                                messageType + "." + field,
                            ) !== -1;
                    } else {
                        this.checkboxes[messageType].expressions[field] = false;
                    }
                }
            }
            this.messageTypes = newMessages;
            this.state.messageTypes = newMessages;
        },
        fieldDoc(msgtype, field) {
            // Message types can carry an instance suffix (e.g. GPYW[1]) which the
            // metadata is not keyed by, so strip it before looking the docs up.
            const docs = this.messageDocs[msgtype.split("[")[0]];
            return docs ? docs[field.split("[")[0]] || "" : "";
        },
        isPlotted(message, field) {
            const fullname = message + "." + field;
            for (const field of this.state.expressions) {
                if (field.name === fullname) {
                    return true;
                }
            }
            return false;
        },
        getMessageNumericField(message) {
            const numberFields = [];
            if (message && message.fieldnames) {
                for (const field of message.fieldnames) {
                    if (!Number.isNaN(Number(message[field]))) {
                        numberFields.push(field);
                    }
                }
            }
            return numberFields;
        },
        toggle(message, item) {
            this.state.plotOn = true;
            this.$nextTick(function () {
                this.$eventHub.$emit("togglePlot", message + "." + item);
            });
        },
        isPlottable(msgtype, item) {
            return item !== "TimeUS";
        },
        findMessagesInExpression(expression) {
            // delete all expressions after dots (and dots)
            const toDelete = /\.[A-Za-z-0-9_]+/g;
            const name = expression.replace(toDelete, "");
            const RE = /[A-Z][A-Z0-9_]+(\[0-9\])?/g;
            const fields = name.match(RE);
            if (fields === null) {
                return [];
            }
            return fields;
        },
        isAvailable(msg) {
            const msgRe = /[A-Z][A-Z0-9_]+(\[\d\])?(\.\w+)?/g;
            const match = msg[0].match(msgRe);
            if (!match) {
                return true;
            }
            const msgName = match[0].split(".")[0];
            if (!this.messageTypes[msgName]) {
                return false;
            }
            const fieldName = match[0].split(".")[1];
            if (fieldName === undefined) {
                return true;
            }
            if (!this.messageTypes[msgName].complexFields[fieldName]) {
                console.log("missing field " + msgName + "." + fieldName);
                return false;
            }
            return true;
        },
    },
};
</script>
<style scoped>
/* Filter input */
#filterbox {
    box-sizing: border-box;
    width: calc(100% - 8px);
    height: 32px;
    margin: 6px 4px;
    padding: 0 10px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--well);
    color: var(--text);
    caret-color: var(--accent);
    font: inherit;
    outline: none;
    transition: border-color 0.15s;
}

#filterbox:hover {
    border-color: var(--line-2);
}

#filterbox:focus {
    border-color: rgb(var(--accent-rgb) / 40%);
}

li.input-li:hover {
    background: none;
}

::placeholder {
    color: var(--dim);
    opacity: 1;
}

/* the trash of a plotted field */
.remove-icon {
    color: var(--danger);
}

/* Baseline margin for standalone carets (Plot Individual Field); overridden in flex/grid rows */
i {
    margin: 5px;
}

/* Type row: label, [...], description, caret */
li.type {
    line-height: 30px;
    padding-left: 6px;
    font-size: 12.5px;
    container-type: inline-size;
}

li.type .section {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: 100%;
    min-width: 0;
}

li.type .section > .description {
    order: 2;
    flex: 1 1 auto;
    min-width: 0;
}

li.type .section > i {
    order: 3;
    margin: 0;
    flex-shrink: 0;
}

/* Field row: label, description, trash. Trash column always reserved. */
li.field {
    display: grid;
    grid-template-columns: auto 1fr 1.5rem;
    align-items: center;
    gap: 0.5rem;
    line-height: 28px;
    padding-left: 28px;
    font-size: 12.5px;
    container-type: inline-size;
}

li.field > .description {
    grid-column: 2;
}

li.field > a:last-child {
    grid-column: 3;
    text-align: center;
    margin: 0;
}

/* Description text (shared) */
span.description {
    color: var(--muted);
    font-weight: 400;
    font-size: 11.5px;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    min-width: 0;
}

/* Hide description when row gets narrow */
@container (max-width: 280px) {
    span.description {
        display: none;
    }
}

/* Collapse caret swap */
.expand--open {
    display: none;
}

.is-open .expand--closed {
    display: none;
}

.is-open .expand--open {
    display: inline;
}
</style>
