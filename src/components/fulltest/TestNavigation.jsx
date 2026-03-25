import React from 'react';
import { View, TouchableOpacity, Text, StyleSheet } from 'react-native';
import AntDesign from 'react-native-vector-icons/AntDesign';

export default function TestNavigation({
    currentQuestionIndex,
    filteredQuestions,
    handlePrevious,
    handleNext,
    toggleMarkAsReview,
    markedQuestions,
    question,
    viewAnswersMode,
    hasNextSubject,
    onFinish, // ✅ Receive onFinish
    isFinish, // ✅ Receive isFinish
}) {
    const isLast = currentQuestionIndex === filteredQuestions.length - 1;
    // Enable button if it's NOT the last question OR if there is a next subject OR if it's the finish button
    const isNextDisabled = (isLast && !hasNextSubject && !isFinish);

    return (
        <View style={navstyles.container}>

            {/* ✅ Previous Button */}
            <TouchableOpacity
                onPress={handlePrevious}
                disabled={currentQuestionIndex === 0}
                style={[navstyles.btn, { width: "20%" }]}
            >
                <Text style={[navstyles.btnText, { color: '#fff', }]}>   <AntDesign name="arrowleft" color="#fff" size={24} /></Text>
            </TouchableOpacity>

            {/* ✅ Mark Review / Unmark Review */}
            {viewAnswersMode ? null : (
                <TouchableOpacity
                    onPress={() => toggleMarkAsReview(question?.id)}
                    style={[
                        navstyles.btn,
                        {
                            width: "60%",
                            backgroundColor: markedQuestions[question?.id]
                                ? '#F59E0B'
                                : '#E5E7EB',
                            color: markedQuestions[question?.id] ? '#fff' : '#000',
                        }
                    ]}
                >
                    <Text style={navstyles.btnTextCenter}>
                        {markedQuestions[question?.id] ? 'Unmark Review' : 'Mark for Review'}
                    </Text>
                </TouchableOpacity>
            )}
            {/* ✅ Next / Finish Button */}
            <TouchableOpacity
                onPress={isFinish ? onFinish : handleNext}
                disabled={isNextDisabled}
                style={[
                    navstyles.btn,
                    { width: "20%" },
                    viewAnswersMode
                        ? { borderLeftWidth: 1, borderLeftColor: "#fff" }
                        : { borderLeftWidth: 0 },
                    // Style for Next Subject
                    (isLast && hasNextSubject) ? { backgroundColor: '#581c87' } : {},
                    // Style for Finish
                    isFinish ? { backgroundColor: '#22C55E' } : {}
                ]}

            >
                <Text style={[navstyles.btnText, { color: '#fff', }]}>
                    {viewAnswersMode ? (
                        isLast ? "View Test" : <AntDesign name="arrowright" color="#fff" size={24} />
                    ) : isFinish ? (
                        "Finish"
                    ) : (
                        <AntDesign name={isLast && hasNextSubject ? "stepforward" : "arrowright"} color="#fff" size={24} />
                    )}
                </Text>
            </TouchableOpacity>

        </View>
    );
}

const navstyles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    btn: {
        flex: 1,
        alignItems: 'center',
        paddingVertical: 16,

    },
    btnTextCenter: {
        fontSize: 15,
        fontFamily: 'Poppins-SemiBold',
        textAlign: 'center',
        color: '#000',
    }
});
