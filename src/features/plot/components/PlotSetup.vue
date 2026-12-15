<template>
    <div>
        <ul>
            <li class="type">
                <div v-collapse-toggle="'plotsetupcontent'">
                    <a class="section">
                        Plots Setup
                        <i
                            class="expand expand--closed fa-solid fa-caret-right"
                        ></i>
                        <i
                            class="expand expand--open fa-solid fa-caret-down"
                        ></i>
                    </a>
                </div>
            </li>
        </ul>
        <Collapse name="plotsetupcontent" class="menu-content" visible>
            <ul class="colorpicker plot-wrapper">
                <template v-if="state.expressions.length">
                    <template
                        v-for="(field, index) in state.expressions"
                        :key="'field' + index"
                    >
                        <li class="field plotsetup">
                            <!-- the expression, and the nickname shown for it in the plot -->
                            <div class="expression-col">
                                <expression-editor
                                    v-model="field.name"
                                    :suggestions="completionOptions"
                                    class="expression-editor"
                                />
                                <input
                                    v-model.trim="field.label"
                                    class="nickname-input"
                                    type="text"
                                    placeholder="Nickname"
                                    spellcheck="false"
                                    :aria-label="'Nickname for ' + field.name"
                                />
                            </div>
                            <button
                                type="button"
                                class="axis-toggle"
                                :aria-label="
                                    'Plot axis: ' +
                                    field.axis +
                                    '. Click to advance.'
                                "
                                title="Click to advance axis"
                                @click="advanceAxis(field)"
                            >
                                {{ field.axis }}
                            </button>
                            <color-picker
                                v-model="field.color"
                                :colors="state.allColors"
                                aria-label="Plot color"
                            />
                            <a
                                class="remove-button"
                                @click="
                                    $eventHub.$emit('togglePlot', field.name)
                                "
                            >
                                <i
                                    class="expand fa-solid fa-trash"
                                    title="Remove data"
                                ></i>
                            </a>
                        </li>
                        <li v-if="state.expressionErrors[index]" class="error">
                            <i
                                class="fa-solid fa-circle-exclamation error"
                                :title="state.expressionErrors[index]"
                            ></i>
                            {{ state.expressionErrors[index] }}
                        </li>
                    </template>
                </template>
            </ul>
            <!-- BUTTONS -->
            <div class="btns-wrapper">
                <button class="add-expression" @click="createNewExpression">
                    <i class="fa-solid fa-plus" aria-hidden="true"></i>Add
                    Expression
                </button>
                <button
                    v-if="state.expressions.length > 0"
                    class="save-preset"
                    @click="openSaveModal"
                >
                    <i class="fa-solid fa-circle-check" aria-hidden="true"></i
                    >Save Preset
                </button>
                <button
                    v-if="state.expressions.length > 0"
                    class="save-preset"
                    @click="clearExpressions(state)"
                >
                    <i class="fa-solid fa-ban" aria-hidden="true"></i>
                    Clear
                </button>
            </div>
        </Collapse>
        <!-- MODAL -->
        <Modal
            :show="saveModalOpen"
            @ok="handleOk"
            @cancel="saveModalOpen = false"
        >
            <form @submit.prevent="handleOk">
                <label for="name-input" class="form-label"
                    >New Preset Name</label
                >
                <input
                    id="name-input"
                    ref="nameInput"
                    v-model="name"
                    class="form-control"
                    placeholder="Attitude/OtherRoll"
                    required
                    autofocus
                />
            </form>
        </Modal>
    </div>
</template>
<script>
import {
    store,
    firstFreeAxis,
    firstFreeColor,
    clearExpressions,
} from "@/shared/stores/index.js";
import ExpressionEditor from "./ExpressionEditor.vue";
import ColorPicker from "./ColorPicker.vue";
import Collapse from "@/shared/ui/Collapse.vue";
import Modal from "@/shared/ui/Modal.vue";

export default {
    name: "PlotSetup",
    components: {
        ExpressionEditor,
        ColorPicker,
        Collapse,
        Modal,
    },
    data() {
        return {
            state: store,
            name: "",
            saveModalOpen: false,
        };
    },
    computed: {
        additionalCompletionItems() {
            const additionalCompletionItems = [
                "mag_heading_df(MAG[0],ATT)",
                "mag_heading(RAW_IMU,ATTITUDE)",
                "max(x,y)",
                "min(x,y)",
            ];
            for (const name of this.state.namedFloats) {
                additionalCompletionItems.push(
                    `named(NAMED_VALUE_FLOAT,"${name}")`,
                );
            }
            return additionalCompletionItems;
        },
        completionOptions() {
            const messageOptions = Object.keys(this.state.messageTypes).flatMap(
                (key) => {
                    const fields = this.state.messageTypes[key].expressions.map(
                        (field) => `${key}.${field}`,
                    );
                    return [key, ...fields];
                },
            );
            return [...this.additionalCompletionItems, ...messageOptions];
        },
    },
    methods: {
        clearExpressions,
        advanceAxis(field) {
            const axes = this.state.allAxis;
            const currentIndex = axes.indexOf(field.axis);
            field.axis = axes[(currentIndex + 1) % axes.length];
        },
        createNewExpression() {
            this.state.plotOn = true;
            this.$nextTick(() => {
                this.state.expressions.push({
                    name: "1+1",
                    color: firstFreeColor(this.state),
                    axis: firstFreeAxis(this.state),
                });
            });
        },
        savePreset(name) {
            const myStorage = globalThis.localStorage;
            const saved = JSON.parse(myStorage.getItem("savedFields")) || {};
            // [expression, axis, colour, (user preset flag), nickname]
            saved[name] = this.state.expressions.map((field) => [
                field.name,
                field.axis,
                field.color,
                field.function,
                field.label || null,
            ]);
            myStorage.setItem("savedFields", JSON.stringify(saved));
            this.$eventHub.$emit("presetsChanged");
        },

        openSaveModal() {
            this.name = "";
            this.saveModalOpen = true;
        },
        handleOk() {
            if (this.name.length > 0) {
                this.savePreset(this.name);
                this.saveModalOpen = false;
            }
        },
    },
};
</script>
<style scoped>
/* MAIN: as tall as its rows, nothing when nothing is plotted */
.plot-wrapper {
    overflow: hidden auto;
}

ul.colorpicker li {
    cursor: default;
    font-size: 13px;
}

ul.colorpicker li:hover {
    background: none;
}

ul.colorpicker li a {
    cursor: pointer;
}

li.field {
    padding: 3px 0 3px 6px;
    line-height: 26px;
}

li.plotsetup {
    display: flex;
    align-items: flex-start;
    gap: 6px;
}

.expression-col {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

li.plotsetup .expression-editor {
    width: 100%;
    min-width: 0;
}

/* a quiet line under the expression until it is used */
.nickname-input {
    box-sizing: border-box;
    width: 100%;
    height: 24px;
    padding: 0 10px;
    border: 1px solid transparent;
    border-radius: 6px;
    background: transparent;
    color: var(--accent);
    font-size: 12px;
    font-weight: 600;
    outline: none;
    transition:
        border-color 0.15s,
        background 0.15s;
}

.nickname-input::placeholder {
    color: var(--dim);
    font-weight: 400;
}

.nickname-input:hover {
    border-color: var(--line);
}

.nickname-input:focus {
    border-color: rgb(var(--accent-rgb) / 40%);
    background: var(--well);
}

li.plotsetup .axis-toggle,
li.plotsetup .remove-button {
    flex-shrink: 0;
}

li.plotsetup .remove-button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    margin-top: 2px;
    border-radius: 8px;
    color: var(--muted);
    transition:
        background 0.15s,
        color 0.15s;
}

li.plotsetup .remove-button:hover {
    background: rgb(var(--danger-rgb) / 14%);
    color: var(--danger);
}

li.plotsetup .remove-button i {
    margin: 0;
    color: inherit;
    font-size: 12px;
}

/* Axis toggle -- cycles through state.allAxis on click */

.axis-toggle {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 32px;
    height: 32px;
    padding: 0 8px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--well);
    color: var(--text);
    font: 12px var(--mono);
    cursor: pointer;
    transition:
        background 0.15s,
        border-color 0.15s;
}

.axis-toggle:hover {
    border-color: var(--line-2);
    background: var(--fill-hover);
}

.axis-toggle:focus-visible {
    border-color: rgb(var(--accent-rgb) / 60%);
    outline: none;
}

.error {
    color: var(--bs-danger);
}

/* BUTTONS */

.btns-wrapper {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin: 10px 6px 12px;
}

.add-expression,
.save-preset {
    display: inline-flex;
    flex: 1 1 auto;
    align-items: center;
    justify-content: center;
    gap: 7px;
    height: 32px;
    padding: 0 12px;
    border: 0;
    border-radius: var(--radius-ctl);
    background: var(--btn);
    color: var(--accent-ink);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    transition:
        background 0.15s,
        border-color 0.15s,
        transform 0.1s;
}

.add-expression {
    flex-basis: 100%;
}

.add-expression:hover,
.save-preset:hover {
    background: var(--btn-hover);
}

.add-expression:active,
.save-preset:active {
    background: var(--btn-active);
    transform: scale(0.97);
}

.add-expression:focus-visible,
.save-preset:focus-visible {
    box-shadow: 0 0 0 3px rgb(var(--accent-rgb) / 40%);
    outline: none;
}

.add-expression i,
.save-preset i {
    margin: 0;
}

.expand--open {
    display: none;
}

.is-open .expand--closed {
    display: none;
}

.is-open .expand--open {
    display: inline;
}

li.error {
    padding: 0 8px;
    font-size: 12px;
    line-height: 1.4;
}

li.error i {
    margin-right: 0.25rem;
}
</style>
