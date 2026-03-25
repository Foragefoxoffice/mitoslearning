import React, { useState } from 'react';
import { View, Text, Modal, TouchableOpacity, StyleSheet, TextInput, ScrollView, KeyboardAvoidingView, Platform } from 'react-native';


const OPTIONS = [
    'Wrong/Unclear Question',
    'Wrong/Unclear Option(s)',
    'Wrong/Blurry/No Image(s)',
    'Incorrect Answer Key',
    'Wrong/Unclear Solution',
];


export default function ReportModal({ questionId, onClose, onSubmit }) {
    const [selected, setSelected] = useState([]);
    const [message, setMessage] = useState('');


    const toggle = (opt) => {
        setSelected(prev => prev.includes(opt) ? prev.filter(x => x !== opt) : [...prev, opt]);
    };


    const submit = () => {
        if (selected.length === 0) { alert('Select at least one reason'); return; }
        onSubmit({ questionId, reasons: selected, message });
    };


    return (
        <Modal visible transparent animationType="fade">
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={{ flex: 1 }}
            >
                <View style={repstyles.backdrop} pointerEvents="box-none">
                    <View style={repstyles.box} pointerEvents="auto">
                        <Text style={repstyles.title}>Report Issue</Text>

                        <ScrollView
                            keyboardShouldPersistTaps="always"
                            showsVerticalScrollIndicator={false}
                            style={{ maxHeight: '50%' }}
                        >
                            {OPTIONS.map(opt => (
                                <TouchableOpacity key={opt} style={[repstyles.opt, selected.includes(opt) && repstyles.optSel]} onPress={() => toggle(opt)}>
                                    <Text style={repstyles.optText}>{opt}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>

                        <TextInput
                            value={message}
                            onChangeText={setMessage}
                            placeholder="Additional details (optional)"
                            style={repstyles.input}
                            multiline
                            textAlignVertical="top"
                            editable={true}
                            autoCorrect={false}
                            returnKeyType="done"
                        />

                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <TouchableOpacity style={[repstyles.btn, { backgroundColor: '#E5E7EB' }]} onPress={onClose}><Text style={{ color: "#000" }}>Cancel</Text></TouchableOpacity>
                            <TouchableOpacity style={[repstyles.btn, { backgroundColor: '#31CA31' }]} onPress={submit}><Text style={{ color: '#fff' }}>Submit</Text></TouchableOpacity>
                        </View>
                    </View>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}


const repstyles = StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' },
    box: { width: '92%', maxHeight: '90%', backgroundColor: '#fff', borderRadius: 12, padding: 16 },
    title: { fontSize: 18, fontFamily: 'Poppins-Bold', marginBottom: 10, color: '#000' },
    opt: { padding: 12, borderRadius: 8, borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 8 },
    optSel: { backgroundColor: '#C7D2FE', borderColor: '#C7D2FE' },
    optText: { color: '#000', fontSize: 14, fontFamily: 'Poppins-Medium' },
    input: { minHeight: 80, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 8, padding: 8, marginVertical: 10, color: '#000' },
    btn: { padding: 12, borderRadius: 10, width: '48%', alignItems: 'center' }
});